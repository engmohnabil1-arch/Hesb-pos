import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Scan,
  Barcode,
  Scale,
  AlertCircle,
  Camera,
  CameraOff,
  Volume2,
  RefreshCw,
  Image as ImageIcon,
} from 'lucide-react';
import { Product } from '../types';
import { parseScaleBarcodeEan13 } from '../utils/formatters';
import { ModalShell, StatusIndicator } from './ui/SaasPrimitives';

interface DetectedBarcodeItem {
  rawValue?: string;
}

interface BarcodeDetectorInstance {
  detect: (source: ImageBitmapSource) => Promise<DetectedBarcodeItem[]>;
}

interface BarcodeDetectorConstructor {
  new (options: { formats: string[] }): BarcodeDetectorInstance;
}

interface BarcodeScannerModalProps {
  products: Product[];
  isOpen: boolean;
  onClose: () => void;
  onScanSuccess: (product: Product) => void;
}

// Synthesize a crisp cashier laser beep using Web Audio API (zero external files needed)
function playScannerBeep() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1250, ctx.currentTime);
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.09);
  } catch {
    // ignore audio restrictions
  }
}

function triggerAndroidHaptic(pattern: number | number[] = [30, 40, 30]) {
  try {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(pattern);
    }
  } catch {
    // ignore
  }
}

export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({
  products,
  isOpen,
  onClose,
  onScanSuccess,
}) => {
  const [manualCode, setManualCode] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraStatusText, setCameraStatusText] = useState<string>(
    'جاري تشغيل الكاميرا لقراءة الباركود...'
  );

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanIntervalRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = useCallback(() => {
    if (scanIntervalRef.current) {
      window.clearInterval(scanIntervalRef.current);
      scanIntervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  // Supports both standard product barcodes AND 13-digit electronic scale barcodes (Prefix 21 + 5-digit SKU + 5-digit weight in grams)
  const handleProcessBarcode = useCallback(
    (codeInput: string) => {
      const code = codeInput.trim();
      setErrorMsg('');

      if (!code) return;

      // 1. Check if it's an Electronic Weighing Scale Barcode (EAN-13 starting with 20, 21, or 22)
      const scaleResult = parseScaleBarcodeEan13(code, products);
      if (scaleResult) {
        playScannerBeep();
        triggerAndroidHaptic();
        stopCamera();
        onScanSuccess(scaleResult.scaledProduct);
        onClose();
        return;
      }

      // 2. Standard Barcode / SKU lookup
      const found = products.find(
        (p) => p.barcode === code || p.sku.toLowerCase() === code.toLowerCase()
      );
      if (found) {
        playScannerBeep();
        triggerAndroidHaptic();
        stopCamera();
        onScanSuccess(found);
        onClose();
      } else {
        triggerAndroidHaptic(80);
        setErrorMsg(
          `صنف غير معرف — الباركود (${code}) غير مسجل في قاعدة بيانات الأصناف، تأكد من الرقم أو سجّل الصنف أولاً`
        );
      }
    },
    [products, onScanSuccess, onClose, stopCamera]
  );

  const startAndroidCamera = useCallback(
    async (preferredFacing: 'environment' | 'user' = facingMode) => {
      stopCamera();
      setErrorMsg('');
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraStatusText(
          'الكاميرا المباشرة غير مدعومة في هذا المتصفح — استخدم زر تصوير الباركود أو الإدخال بالأسفل'
        );
        return;
      }

      try {
        setCameraStatusText('جاري فتح عدسة الكاميرا...');
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: preferredFacing },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          });
        } catch {
          // Universal fallback for laptop webcams or devices without environment camera constraint
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.setAttribute('playsinline', 'true');
          await videoRef.current.play().catch(() => {});
        }
        setCameraActive(true);

        const BarcodeDetectorClass = (
          window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor }
        ).BarcodeDetector;
        if (BarcodeDetectorClass) {
          setCameraStatusText('وجه الكاميرا نحو باركود الصنف أو ستيكر الميزان');
          const detector = new BarcodeDetectorClass({
            formats: [
              'ean_13',
              'ean_8',
              'code_128',
              'code_39',
              'qr_code',
              'upc_a',
              'upc_e',
            ],
          });

          scanIntervalRef.current = window.setInterval(async () => {
            if (!videoRef.current || videoRef.current.readyState < 2) return;
            try {
              const barcodes = await detector.detect(videoRef.current);
              if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
                handleProcessBarcode(String(barcodes[0].rawValue));
              }
            } catch {
              // ignore frame detection error
            }
          }, 250);
        } else {
          setCameraStatusText(
            'الكاميرا مفتوحة ونشطة — وجه الباركود أو اكتب الكود بالأسفل'
          );
        }
      } catch (err: unknown) {
        setCameraActive(false);
        const errName =
          err && typeof err === 'object' && 'name' in err
            ? String((err as { name?: string }).name)
            : '';
        const isPermissionDenied =
          errName === 'NotAllowedError' || errName === 'PermissionDeniedError';
        setCameraStatusText(
          isPermissionDenied
            ? 'يرجى السماح بصلاحية الكاميرا من المتصفح (أيقونة القفل بجانب الرابط) أو اضغط "تصوير الباركود" بالأسفل'
            : 'تعذر فتح الكاميرا المباشرة — اضغط "تصوير الباركود" بالأسفل أو اكتب الكود يدوياً'
        );
      }
    },
    [stopCamera, handleProcessBarcode, facingMode]
  );

  // Scan barcode from a captured photo / image file (works even if live stream is blocked)
  const handleImageCaptureScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');

    const BarcodeDetectorClass = (
      window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor }
    ).BarcodeDetector;
    if (BarcodeDetectorClass) {
      try {
        const bitmap = await createImageBitmap(file);
        const detector = new BarcodeDetectorClass({
          formats: [
            'ean_13',
            'ean_8',
            'code_128',
            'code_39',
            'qr_code',
            'upc_a',
            'upc_e',
          ],
        });
        const results = await detector.detect(bitmap);
        if (results && results.length > 0 && results[0].rawValue) {
          handleProcessBarcode(String(results[0].rawValue));
          return;
        }
        setErrorMsg('لم يتم العثور على باركود واضح في الصورة، حاول تقريب الكاميرا أو اكتب الرقم');
      } catch {
        setErrorMsg('تعذر قراءة الصورة، يرجى كتابة رقم الباركود أو اختيار الصنف');
      }
    } else {
      setErrorMsg(
        'متصفحك الحالي لا يدعم قراءة الباركود من الصور تلقائياً — يرجى استخدام Chrome على الأندرويد أو كتابة الكود'
      );
    }
  };

  useEffect(() => {
    if (isOpen) {
      startAndroidCamera(facingMode);
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [isOpen, facingMode, startAndroidCamera, stopCamera]);

  if (!isOpen) return null;

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleProcessBarcode(manualCode);
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={() => {
        stopCamera();
        onClose();
      }}
      title="ماسح الباركود الذكي والميزان"
      subtitle="مسح بالكاميرا، باركود الميزان الإلكتروني، أو الإدخال اليدوي السريع"
      icon={<Scan className="h-5 w-5" />}
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4">
        {/* Camera Quick Controls Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
          <StatusIndicator
            tone={cameraActive ? 'success' : 'neutral'}
            label={cameraActive ? 'الكاميرا متصلة وتعمل' : 'الكاميرا متوقفة'}
          />
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                const nextMode = facingMode === 'environment' ? 'user' : 'environment';
                setFacingMode(nextMode);
              }}
              className="px-3.5 py-1.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              title="تبديل الكاميرا الأمامية / الخلفية"
            >
              <RefreshCw className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
              <span>تبديل العدسة</span>
            </button>

            <button
              type="button"
              onClick={() => (cameraActive ? stopCamera() : startAndroidCamera(facingMode))}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                cameraActive
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100 dark:hover:bg-emerald-950/60'
                  : 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] hover:opacity-90'
              }`}
            >
              {cameraActive ? (
                <>
                  <Camera className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>إيقاف الكاميرا</span>
                </>
              ) : (
                <>
                  <CameraOff className="h-3.5 w-3.5 shrink-0" />
                  <span>تشغيل الكاميرا</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Live Camera Viewfinder */}
        <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] flex flex-col items-center justify-center shadow-inner">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`absolute inset-0 h-full w-full object-cover ${
              cameraActive ? 'opacity-100' : 'opacity-0'
            }`}
          />

          {/* Laser Guide Overlay */}
          <div className="absolute inset-x-8 h-0.5 bg-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.85)] z-10 pointer-events-none" />

          {!cameraActive ? (
            <div className="relative z-10 max-w-xs border border-[var(--md-sys-color-outline-variant)] rounded-2xl flex flex-col items-center justify-center p-4 text-center bg-[var(--md-sys-color-surface-container-lowest)]/90 backdrop-blur-sm space-y-2.5">
              <div className="h-10 w-10 rounded-xl bg-[var(--md-sys-color-primary-container)] border border-[var(--md-sys-color-outline-variant)] flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                <Barcode className="h-5 w-5" />
              </div>
              <span className="text-xs text-[var(--md-sys-color-on-surface)] font-semibold leading-snug">
                {cameraStatusText}
              </span>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => startAndroidCamera(facingMode)}
                  className="px-3.5 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Camera className="h-3.5 w-3.5 shrink-0" />
                  <span>إعادة فتح الكاميرا</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3.5 py-1.5 rounded-full bg-white hover:bg-slate-100 text-slate-900 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <ImageIcon className="h-3.5 w-3.5 shrink-0" />
                  <span>تصوير الباركود</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="relative z-10 h-24 w-60 border-2 border-dashed border-white/75 rounded-2xl flex flex-col items-center justify-end p-2.5 text-center pointer-events-none">
              <span className="text-[11px] text-[var(--md-sys-color-on-surface)] font-semibold bg-[var(--md-sys-color-surface-container-lowest)]/90 px-2.5 py-0.5 rounded-full">
                {cameraStatusText}
              </span>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            aria-label="رفع صورة باركود"
            onChange={handleImageCaptureScan}
            className="hidden"
          />

          <div className="absolute bottom-2.5 right-2.5 z-10 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--md-sys-color-surface-container-lowest)]/90 border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] text-[11px] font-medium">
            <Volume2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>صوت واهتزاز تلقائي عند اللقط</span>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-800 dark:text-rose-200 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-700 dark:text-rose-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Manual Barcode Input */}
        <form onSubmit={handleManualSubmit} className="flex gap-2">
          <input
            type="text"
            inputMode="numeric"
            aria-label="رقم الباركود أو الكود المختصر"
            placeholder="اكتب رقم الباركود أو الكود المختصر (SKU)..."
            value={manualCode}
            onChange={(e) => {
              setManualCode(e.target.value);
              setErrorMsg('');
            }}
            className="flex-1 h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3.5 text-xs text-[var(--md-sys-color-on-surface)] font-mono tabular-nums placeholder:font-sans placeholder:text-[var(--md-sys-color-on-surface-variant)]/70 focus:outline-none focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:border-[var(--md-sys-color-primary)]"
          />
          <button
            type="submit"
            className="h-10 px-5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            إدخال
          </button>
        </form>

        {/* Electronic Scale Barcode Quick Simulation */}
        <div className="md3-card p-3.5 space-y-2.5">
          <span className="text-xs text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5 font-bold">
            <Scale className="h-4 w-4 text-[var(--md-sys-color-primary)] shrink-0" />
            <span>تجربة سريعة لباركود الميزان الإلكتروني (وزن + سعر تلقائي)</span>
          </span>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => handleProcessBarcode('2101000001259')}
              className="md3-card-interactive p-3 text-right cursor-pointer"
            >
              <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                وزن ميزان (125 جم)
              </div>
              <div className="font-mono tabular-nums text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                2101000001259
              </div>
            </button>
            <button
              type="button"
              onClick={() => handleProcessBarcode('2102000005004')}
              className="md3-card-interactive p-3 text-right cursor-pointer"
            >
              <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                وزن ميزان (500 جم)
              </div>
              <div className="font-mono tabular-nums text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                2102000005004
              </div>
            </button>
          </div>
        </div>

        {/* Standard Quick Test Barcodes */}
        <div className="space-y-2">
          <span className="text-xs text-[var(--md-sys-color-on-surface-variant)] block font-bold">
            أصناف جاهزة بالباركود العادي (لمس سريع):
          </span>
          <div className="space-y-1.5 max-h-32 overflow-y-auto no-scrollbar">
            {products.slice(0, 4).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  playScannerBeep();
                  triggerAndroidHaptic();
                  stopCamera();
                  onScanSuccess(p);
                  onClose();
                }}
                className="w-full md3-card-interactive flex items-center justify-between gap-2 p-2.5 text-xs text-right cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="font-bold text-[var(--md-sys-color-on-surface)] truncate">{p.nameEg}</div>
                  <div className="font-mono tabular-nums text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                    {p.barcode}
                  </div>
                </div>
                <span className="text-[11px] text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 px-2.5 py-1 rounded-full font-bold whitespace-nowrap shrink-0">
                  إضافة فورية
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </ModalShell>
  );
};
