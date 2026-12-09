// Gemini vision menu-image parsing handler (timeout/abort, model fallback, error mapping).
// Extracted verbatim from server.ts (Phase 7, step 21) — dedented one level, no logic change.
import type { Request, Response } from 'express';
import { GoogleGenAI, Type } from '@google/genai';

export async function handleMenuImagesParse(req: Request, res: Response) {
    const VISION_TOTAL_TIMEOUT_MS = 52_000;
    const overallAbortController = new AbortController();
    let timedOut = false;
    let clientDisconnected = false;

    const timeoutHandle = setTimeout(() => {
      timedOut = true;
      overallAbortController.abort(new Error('MENU_VISION_TIMEOUT'));
    }, VISION_TOTAL_TIMEOUT_MS);

    const onClientClose = () => {
      if (!res.writableEnded) {
        clientDisconnected = true;
        overallAbortController.abort(new Error('CLIENT_DISCONNECTED'));
      }
    };
    res.on('close', onClientClose);

    try {
      const apiKey = (process.env.GEMINI_API_KEY || '').trim();
      if (!apiKey) {
        res.status(503).json({
          ok: false,
          code: 'GEMINI_KEY_MISSING',
          error:
            'مفتاح الذكاء الاصطناعي GEMINI_API_KEY غير مهيأ في متغيرات الخادم (Settings > Secrets). أضفه ثم أعد المحاولة.',
        });
        return;
      }

      const rawPages = Array.isArray(req.body?.pages) ? req.body.pages : [];
      if (rawPages.length === 0) {
        res.status(400).json({
          ok: false,
          code: 'NO_PAGES',
          error: 'يرجى رفع صورة الوجه أو الظهر للمنيو قبل التحليل.',
        });
        return;
      }
      if (rawPages.length > 6) {
        res.status(400).json({
          ok: false,
          code: 'TOO_MANY_PAGES',
          error: 'الحد الأقصى للتحليل في المرة الواحدة هو 6 صفحات.',
        });
        return;
      }

      const businessType = String(req.body?.businessType || 'restaurant_cafe').trim();
      const storeNameInput = String(req.body?.storeName || '').trim();
      const defaultCostPct = Math.min(95, Math.max(5, Number(req.body?.defaultCostPct ?? 45)));
      const costRatio = defaultCostPct / 100;

      const parts: Array<
        | { inlineData: { mimeType: string; data: string } }
        | { text: string }
      > = [];

      const pageLabels: string[] = [];
      let totalBase64Length = 0;
      for (let i = 0; i < rawPages.length; i++) {
        const p = rawPages[i] as { label?: string; mimeType?: string; base64Data?: string };
        const b64 = String(p?.base64Data || '').replace(/^data:[^;]+;base64,/, '').trim();
        const mimeType = String(p?.mimeType || 'image/jpeg').trim();
        const label = String(p?.label || `صفحة ${i + 1}`).trim();
        if (!b64) continue;
        if (!/^(image\/(jpeg|jpg|png|webp)|application\/pdf)$/i.test(mimeType)) {
          res.status(400).json({
            ok: false,
            code: 'UNSUPPORTED_MIME',
            error: `صيغة الملف غير مدعومة (${mimeType}). يرجى استخدام صور JPEG/PNG/WebP أو PDF.`,
          });
          return;
        }
        totalBase64Length += b64.length;
        pageLabels.push(`${i + 1}: ${label}`);
        parts.push({ text: `[صفحة رقم ${i + 1} — ${label}]` });
        parts.push({
          inlineData: {
            mimeType,
            data: b64,
          },
        });
      }

      if (parts.length === 0) {
        res.status(400).json({
          ok: false,
          code: 'EMPTY_PAYLOAD',
          error: 'تعذر قراءة محتوى الملفات المرفوعة.',
        });
        return;
      }

      if (totalBase64Length > 26_000_000) {
        res.status(413).json({
          ok: false,
          code: 'PAYLOAD_TOO_LARGE',
          error:
            'حجم صور المنيو المرفوعة كبير جداً — يرجى ضغط الصور أو تقليل عدد الصفحات والمحاولة مرة أخرى.',
        });
        return;
      }

      const promptText = [
        `حلل المنيو الكامل المكون من (${pageLabels.join(' ، ')}) كوثيقة واحدة مترابطة لنشاط (${businessType})${
          storeNameInput ? ` باسم "${storeNameInput}"` : ''
        }.`,
        'المطلوب استخراج كل الأقسام الفعلية كما هي في المنيو (وإذا استمر قسم من الوجه في الظهر ادمجهما معاً في نفس القسم بدون تكرار).',
        'تحت كل قسم استخرج كل الأصناف الفرعية بالاسم العربي (والإنجليزي إن وجد في الصورة أو ترجمة مهنية مختصرة)، والوصف، والسعر الأساسي.',
        'إذا كان للصنف أحجام أو أوزان متعددة (مثل صغير/وسط/كبير، S/M/L، ربع/نصف/كيلو، سنجل/دبل) ضع كل حجم وسعره داخل مصفوفة variants واجعل price الرئيسي هو أقل سعر حجم.',
        'إذا وُجدت إضافات أو صوصات اختيارية (Modifiers / Add-ons) أضفها في modifiers.',
        'حول جميع الأرقام العربية الهندية (٠١٢٣٤٥٦٧٨٩) إلى أرقام حسابية واضحة، وإذا كان سعر صنف غير مقروء أو مكتوب "حسب الطلب" اجعل price = 0 وضع needsReview = true مع reviewNote يوضح السبب.',
      ].join('\n');
      parts.push({ text: promptText });

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const generateOnce = (modelName: string) =>
        ai.models.generateContent({
          model: modelName,
          contents: { parts },
          config: {
            abortSignal: overallAbortController.signal,
            systemInstruction:
              'أنت مهندس رقمنة منيوهات تجارية لنقاط البيع (POS). اقرأ صور المنيو المرفوعة بدقة عالية وأخرج JSON متوافقاً مع responseSchema فقط دون اختراع أصناف غير موجودة في الصور.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                detectedStoreName: { type: Type.STRING },
                categories: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      nameAr: { type: Type.STRING },
                      nameEn: { type: Type.STRING },
                      sourcePage: { type: Type.STRING },
                      items: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            nameAr: { type: Type.STRING },
                            nameEn: { type: Type.STRING },
                            description: { type: Type.STRING },
                            unit: { type: Type.STRING },
                            price: { type: Type.NUMBER },
                            needsReview: { type: Type.BOOLEAN },
                            reviewNote: { type: Type.STRING },
                            variants: {
                              type: Type.ARRAY,
                              items: {
                                type: Type.OBJECT,
                                properties: {
                                  label: { type: Type.STRING },
                                  price: { type: Type.NUMBER },
                                },
                                required: ['label', 'price'],
                              },
                            },
                            modifiers: {
                              type: Type.ARRAY,
                              items: {
                                type: Type.OBJECT,
                                properties: {
                                  groupName: { type: Type.STRING },
                                  options: {
                                    type: Type.ARRAY,
                                    items: {
                                      type: Type.OBJECT,
                                      properties: {
                                        name: { type: Type.STRING },
                                        priceDelta: { type: Type.NUMBER },
                                      },
                                      required: ['name', 'priceDelta'],
                                    },
                                  },
                                },
                                required: ['groupName', 'options'],
                              },
                            },
                          },
                          required: ['nameAr', 'price'],
                        },
                      },
                    },
                    required: ['nameAr', 'items'],
                  },
                },
              },
              required: ['categories'],
            },
          },
        });

      const raceWithAbort = <T,>(promise: Promise<T>): Promise<T> =>
        new Promise<T>((resolve, reject) => {
          if (overallAbortController.signal.aborted) {
            reject(new Error(timedOut ? 'MENU_VISION_TIMEOUT' : 'CLIENT_DISCONNECTED'));
            return;
          }
          const onAbort = () => {
            reject(new Error(timedOut ? 'MENU_VISION_TIMEOUT' : 'CLIENT_DISCONNECTED'));
          };
          overallAbortController.signal.addEventListener('abort', onAbort, { once: true });
          promise
            .then((val) => {
              overallAbortController.signal.removeEventListener('abort', onAbort);
              resolve(val);
            })
            .catch((err) => {
              overallAbortController.signal.removeEventListener('abort', onAbort);
              reject(err);
            });
        });

      const callModelWithRetry = async (modelName: string) => {
        try {
          return await raceWithAbort(generateOnce(modelName));
        } catch (err) {
          if (overallAbortController.signal.aborted) {
            throw new Error(timedOut ? 'MENU_VISION_TIMEOUT' : 'CLIENT_DISCONNECTED');
          }
          const errMsg = err instanceof Error ? err.message : String(err);
          const isTransient =
            errMsg.includes('429') ||
            errMsg.includes('503') ||
            errMsg.includes('RESOURCE_EXHAUSTED') ||
            errMsg.includes('UNAVAILABLE') ||
            errMsg.includes('ECONNRESET');
          if (!isTransient) throw err;
          await new Promise<void>((resolve, reject) => {
            if (overallAbortController.signal.aborted) {
              reject(new Error(timedOut ? 'MENU_VISION_TIMEOUT' : 'CLIENT_DISCONNECTED'));
              return;
            }
            const retryWait = setTimeout(resolve, 900);
            overallAbortController.signal.addEventListener(
              'abort',
              () => {
                clearTimeout(retryWait);
                reject(new Error(timedOut ? 'MENU_VISION_TIMEOUT' : 'CLIENT_DISCONNECTED'));
              },
              { once: true }
            );
          });
          return await raceWithAbort(generateOnce(modelName));
        }
      };

      const MODEL_CANDIDATES = ['gemini-2.5-flash'] as const;
      let usedModel: string = MODEL_CANDIDATES[0];
      let response: Awaited<ReturnType<typeof generateOnce>> | null = null;
      let lastModelErr: unknown = null;
      for (const candidate of MODEL_CANDIDATES) {
        try {
          usedModel = candidate;
          response = await callModelWithRetry(candidate);
          break;
        } catch (err) {
          lastModelErr = err;
          const msgUpper = (err instanceof Error ? err.message : String(err)).toUpperCase();
          const isMissingModel =
            msgUpper.includes('NOT_FOUND') ||
            msgUpper.includes('404') ||
            msgUpper.includes('IS NOT FOUND FOR API VERSION');
          if (!isMissingModel) throw err;
        }
      }
      if (!response) {
        throw lastModelErr || new Error('NOT_FOUND');
      }
      const rawJsonText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawJsonText) as {
        detectedStoreName?: string;
        categories?: Array<{
          nameAr?: string;
          nameEn?: string;
          sourcePage?: string;
          items?: Array<{
            nameAr?: string;
            nameEn?: string;
            description?: string;
            unit?: string;
            price?: number;
            needsReview?: boolean;
            reviewNote?: string;
            variants?: Array<{ label?: string; price?: number }>;
            modifiers?: Array<{
              groupName?: string;
              options?: Array<{ name?: string; priceDelta?: number }>;
            }>;
          }>;
        }>;
      };

      const palette = ['#0F172A', '#059669', '#B45309', '#1D4ED8', '#7C3AED', '#BE123C', '#0E7490'];
      const normalizeNum = (v: unknown): number => {
        if (typeof v === 'number' && Number.isFinite(v)) return Number(Math.max(0, v).toFixed(2));
        const str = String(v ?? '')
          .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
          .replace(/[^0-9.]/g, '');
        const n = parseFloat(str);
        return Number.isFinite(n) && n >= 0 ? Number(n.toFixed(2)) : 0;
      };

      const mergedCategoriesMap = new Map<
        string,
        {
          id: string;
          nameAr: string;
          nameEn: string;
          color: string;
          sortOrder: number;
          sourcePage: 'front' | 'back' | 'both';
        }
      >();
      const outProducts: Array<Record<string, unknown>> = [];
      let itemCounter = 1;
      let totalVariants = 0;
      let needsReviewCount = 0;

      const rawCats = Array.isArray(parsed.categories) ? parsed.categories : [];
      rawCats.forEach((cat, catIdx) => {
        const nameAr = String(cat.nameAr || `قسم ${catIdx + 1}`).trim();
        const catKey = nameAr.replace(/\s+/g, ' ').toLowerCase();
        let catMeta = mergedCategoriesMap.get(catKey);
        if (!catMeta) {
          const slugBase = nameAr
            .toLowerCase()
            .replace(/[^a-z0-9\u0600-\u06ff]+/g, '_')
            .replace(/^_+|_+$/g, '')
            .slice(0, 26);
          const catId = `cat_${slugBase || 'sec'}_${mergedCategoriesMap.size + 1}`;
          const srcRaw = String(cat.sourcePage || '').toLowerCase();
          const sourcePage: 'front' | 'back' | 'both' =
            srcRaw.includes('front') || srcRaw.includes('وجه')
              ? 'front'
              : srcRaw.includes('back') || srcRaw.includes('ظهر')
              ? 'back'
              : 'both';
          catMeta = {
            id: catId,
            nameAr,
            nameEn: String(cat.nameEn || nameAr).trim(),
            color: palette[mergedCategoriesMap.size % palette.length],
            sortOrder: mergedCategoriesMap.size,
            sourcePage,
          };
          mergedCategoriesMap.set(catKey, catMeta);
        }

        const items = Array.isArray(cat.items) ? cat.items : [];
        items.forEach((it) => {
          const itemNameAr = String(it.nameAr || '').trim();
          if (!itemNameAr) return;
          const idxNum = itemCounter++;
          const sku = `MNU-${String(idxNum).padStart(3, '0')}`;
          const barcode = `6229${String(100000 + idxNum)}`;

          const cleanVariants = Array.isArray(it.variants)
            ? it.variants
                .map((v, vIdx) => {
                  const lbl = String(v.label || '').trim();
                  const vPrice = normalizeNum(v.price);
                  if (!lbl) return null;
                  return {
                    id: `var_${idxNum}_${vIdx + 1}`,
                    label: lbl,
                    price: vPrice,
                    cost: Number((vPrice * costRatio).toFixed(2)),
                    sku: `${sku}-V${vIdx + 1}`,
                  };
                })
                .filter((x): x is NonNullable<typeof x> => x !== null)
            : [];

          let basePrice = normalizeNum(it.price);
          if (basePrice === 0 && cleanVariants.length > 0) {
            const nonZero = cleanVariants.map((v) => v.price).filter((p) => p > 0);
            if (nonZero.length > 0) basePrice = Math.min(...nonZero);
          }

          if (cleanVariants.length > 0) totalVariants += cleanVariants.length;

          const cleanModifiers = Array.isArray(it.modifiers)
            ? it.modifiers
                .map((mg, mIdx) => {
                  const gName = String(mg.groupName || '').trim();
                  const opts = Array.isArray(mg.options)
                    ? mg.options
                        .map((o, oIdx) => {
                          const oName = String(o.name || '').trim();
                          if (!oName) return null;
                          return {
                            id: `mod_${idxNum}_${mIdx}_${oIdx}`,
                            name: oName,
                            priceDelta: normalizeNum(o.priceDelta),
                          };
                        })
                        .filter((x): x is NonNullable<typeof x> => x !== null)
                    : [];
                  if (!gName || opts.length === 0) return null;
                  return {
                    id: `modgrp_${idxNum}_${mIdx}`,
                    name: gName,
                    required: false,
                    options: opts,
                  };
                })
                .filter((x): x is NonNullable<typeof x> => x !== null)
            : [];

          const hasZeroPriceVariant = cleanVariants.some((v) => v.price <= 0);
          const needsPriceReview = Boolean(it.needsReview) || basePrice <= 0 || hasZeroPriceVariant;
          if (needsPriceReview) needsReviewCount++;

          outProducts.push({
            id: `prod-menu-${Date.now()}-${idxNum}`,
            sku,
            barcode,
            nameAr: itemNameAr,
            nameEg: itemNameAr,
            nameEn: String(it.nameEn || itemNameAr).trim(),
            category: catMeta!.id,
            categoryNameAr: catMeta!.nameAr,
            categoryNameEn: catMeta!.nameEn,
            description: it.description ? String(it.description).trim() : undefined,
            price: basePrice,
            cost: Number((basePrice * costRatio).toFixed(2)),
            stock: 100,
            unit: String(it.unit || 'طلب').trim() || 'طلب',
            variants: cleanVariants.length > 0 ? cleanVariants : undefined,
            modifiers: cleanModifiers.length > 0 ? cleanModifiers : undefined,
            availableSizes: cleanVariants.length > 0 ? cleanVariants.map((v) => v.label) : undefined,
            needsPriceReview,
            reviewNote:
              it.reviewNote ||
              (basePrice <= 0 ? 'السعر غير واضح أو يحتاج مراجعة يدوية' : undefined),
            imageUrl: '',
            lowStockThreshold: 5,
          });
        });
      });

      if (res.headersSent || clientDisconnected) return;
      const outCategories = Array.from(mergedCategoriesMap.values());
      res.json({
        ok: true,
        model: usedModel,
        storeName: storeNameInput || parsed.detectedStoreName || undefined,
        categories: outCategories,
        products: outProducts,
        summary: {
          totalCategories: outCategories.length,
          totalProducts: outProducts.length,
          totalVariants,
          needsReviewCount,
        },
      });
    } catch (err: unknown) {
      if (clientDisconnected || res.headersSent) return;
      const rawMsg =
        err instanceof Error
          ? err.message
          : 'حدث خطأ أثناء تحليل المنيو عبر خادم الذكاء البصري.';
      const upper = rawMsg.toUpperCase();
      const isTimeout =
        timedOut ||
        rawMsg === 'MENU_VISION_TIMEOUT' ||
        upper.includes('ABORT') ||
        upper.includes('TIMEOUT');
      const isKeyErr =
        upper.includes('API_KEY_INVALID') ||
        upper.includes('PERMISSION_DENIED') ||
        upper.includes('API KEY NOT VALID');
      const isQuotaErr =
        upper.includes('RESOURCE_EXHAUSTED') || upper.includes('429');
      const isModelNotFound =
        upper.includes('NOT_FOUND') || upper.includes('404');
      const isJsonSyntax = err instanceof SyntaxError;

      let statusCode = 502;
      let errCode = 'VISION_UPSTREAM_ERROR';
      let userFriendlyMsg =
        'تعذر تحليل صور المنيو حالياً من خادم الذكاء البصري — حاول تقليل عدد الصفحات أو وضوح الصورة وأعد المحاولة.';

      if (isTimeout) {
        statusCode = 504;
        errCode = 'VISION_TIMEOUT';
        userFriendlyMsg =
          'انتهت مهلة تحليل صور المنيو (52 ثانية) — جرب تقليل عدد الصور إلى صفحتين (وش وضهر) أو تحسين الإضاءة وإعادة المحاولة.';
      } else if (isKeyErr) {
        statusCode = 502;
        errCode = 'GEMINI_KEY_INVALID';
        userFriendlyMsg =
          'مفتاح GEMINI_API_KEY على الخادم غير صالح أو يفتقر للصلاحية — راجع إعداد المفتاح في Settings > Secrets.';
      } else if (isQuotaErr) {
        statusCode = 429;
        errCode = 'GEMINI_QUOTA_EXCEEDED';
        userFriendlyMsg =
          'تم تجاوز حصة طلبات Gemini API مؤقتاً (Rate Limit / Quota) — انتظر دقيقة ثم أعد المحاولة أو حدّث خطة المفتاح في Settings > Secrets.';
      } else if (isModelNotFound) {
        statusCode = 502;
        errCode = 'GEMINI_MODEL_NOT_FOUND';
        userFriendlyMsg =
          'موديل التحليل (gemini-2.5-flash) غير متاح لهذا المفتاح في هذه المنطقة حالياً.';
      } else if (isJsonSyntax) {
        statusCode = 502;
        errCode = 'VISION_JSON_INVALID';
        userFriendlyMsg =
          'أرجع الذكاء الاصطناعي بيانات غير مكتملة — تأكد أن الصور أوضح وأعد التحليل.';
      }

      console.error('[Hesba Menu Vision] Parse error:', rawMsg);
      res.status(statusCode).json({
        ok: false,
        code: errCode,
        error: userFriendlyMsg,
      });
    } finally {
      clearTimeout(timeoutHandle);
      res.off('close', onClientClose);
    }
}
