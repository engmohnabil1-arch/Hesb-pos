import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Scan,
  X,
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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-3 sm:p-4 overflow-y-auto"
      onClick={() => {
        stopCamera();
        onClose();
      }}
      dir="rtl"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="ماسح الباركود الذكي والميزان"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xl space-y-3.5 text-slate-900 my-auto"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
            <Scan className="h-4 w-4 text-slate-900 shrink-0" />
            <span>ماسح الباركود والميزان</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                const nextMode = facingMode === 'environment' ? 'user' : 'environment';
                setFacingMode(nextMode);
              }}
              className="px-2 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
              title="تبديل الكاميرا الأمامية / الخلفية"
            >
              <RefreshCw className="h-3.5 w-3.5 shrink-0" />
              <span>تبديل العدسة</span>
            </button>

            <button
              type="button"
              onClick={() => (cameraActive ? stopCamera() : startAndroidCamera(facingMode))}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                cameraActive
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              {cameraActive ? (
                <>
                  <Camera className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  <span>متصلة</span>
                </>
              ) : (
                <>
                  <CameraOff className="h-3.5 w-3.5 shrink-0" />
                  <span>تشغيل الكاميرا</span>
                </>
              )}
            </button>
            <button
              type="button"
              aria-label="إغلاق الماسح"
              onClick={() => {
                stopCamera();
                onClose();
              }}
              className="text-slate-500 hover:text-slate-900 p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 transition-colors shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Live Camera Viewfinder */}
        <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-slate-900 border border-slate-300 flex flex-col items-center justify-center">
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
          <div className="absolute inset-x-6 h-0.5 bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.75)] z-10 pointer-events-none" />

          {!cameraActive ? (
            <div className="relative z-10 max-w-xs border border-dashed border-slate-500 rounded-xl flex flex-col items-center justify-center p-3 text-center bg-slate-900/80 backdrop-blur-[2px] space-y-2">
              <Barcode className="h-7 w-7 text-emerald-400" />
              <span className="text-xs text-white font-semibold leading-snug">
                {cameraStatusText}
              </span>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => startAndroidCamera(facingMode)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <Camera className="h-3.5 w-3.5 shrink-0" />
                  <span>إعادة فتح الكاميرا</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-900 text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <ImageIcon className="h-3.5 w-3.5 shrink-0" />
                  <span>تصوير الباركود</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="relative z-10 h-24 w-56 border-2 border-dashed border-white/70 rounded-xl flex flex-col items-center justify-end p-2 text-center pointer-events-none">
              <span className="text-[11px] text-white font-semibold bg-slate-900/75 px-2 py-0.5 rounded">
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

          <div className="absolute bottom-2 right-2 z-10 flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900/75 text-white text-[11px] font-medium">
            <Volume2 className="h-3 w-3 text-emerald-400 shrink-0" />
            <span>صوت واهتزاز تلقائي عند اللقط</span>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-700" />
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
            className="flex-1 rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 font-mono tabular-nums placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
          />
          <button
            type="submit"
            className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            إدخال
          </button>
        </form>

        {/* Electronic Scale Barcode Quick Simulation */}
        <div className="space-y-1.5">
          <span className="text-xs text-slate-900 flex items-center gap-1.5 font-semibold">
            <Scale className="h-3.5 w-3.5 text-slate-700 shrink-0" />
            <span>تجربة سريعة لباركود الميزان الإلكتروني (وزن + سعر تلقائي):</span>
          </span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleProcessBarcode('2101000001259')}
              className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 hover:border-slate-400 hover:bg-slate-100 text-right transition-colors"
            >
              <div className="text-xs font-bold text-slate-900">
                وزن ميزان (125 جم)
              </div>
              <div className="font-mono tabular-nums text-[11px] text-slate-600 mt-0.5">
                2101000001259
              </div>
            </button>
            <button
              type="button"
              onClick={() => handleProcessBarcode('2102000005004')}
              className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 hover:border-slate-400 hover:bg-slate-100 text-right transition-colors"
            >
              <div className="text-xs font-bold text-slate-900">
                وزن ميزان (500 جم)
              </div>
              <div className="font-mono tabular-nums text-[11px] text-slate-600 mt-0.5">
                2102000005004
              </div>
            </button>
          </div>
        </div>

        {/* Standard Quick Test Barcodes */}
        <div>
          <span className="text-xs text-slate-600 block mb-1.5 font-semibold">
            أصناف جاهزة بالباركود العادي (لمس سريع):
          </span>
          <div className="space-y-1.5 max-h-28 overflow-y-auto no-scrollbar">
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
                className="w-full flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs hover:border-slate-400 hover:bg-slate-100 text-right transition-colors"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 truncate">{p.nameEg}</div>
                  <div className="font-mono tabular-nums text-[11px] text-slate-600">
                    {p.barcode}
                  </div>
                </div>
                <span className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md font-semibold whitespace-nowrap shrink-0">
                  إضافة فورية
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
