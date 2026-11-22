import { useEffect, useRef, useState, useCallback } from 'react';

export interface UseBarcodeScannerOptions {
  onScan: (barcode: string) => void;
  enabled?: boolean;
  maxIntervalMs?: number;
  minCodeLength?: number;
  playSound?: boolean;
}

/**
 * Hardware barcode scanner hook for USB/Bluetooth Keyboard Wedge scanners.
 * Captures rapid keystroke bursts (< maxIntervalMs between chars) whether focus
 * is on the search input or anywhere else on the POS screen, without dropping
 * the first character or interfering with normal manual typing.
 */
export function useBarcodeScanner({
  onScan,
  enabled = true,
  maxIntervalMs = 55,
  minCodeLength = 3,
  playSound = true,
}: UseBarcodeScannerOptions) {
  const [lastScannedCode, setLastScannedCode] = useState<string>('');
  const [scanCount, setScanCount] = useState<number>(0);

  const bufferRef = useRef<string>('');
  const rapidStreakRef = useRef<number>(0);
  const lastKeyTimeRef = useRef<number>(0);
  const onScanRef = useRef(onScan);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  const playSuccessBeep = useCallback(() => {
    if (!playSound) return;
    try {
      if (typeof window !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate?.(35);
      }
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1760, ctx.currentTime);
      gain.gain.setValueAtTime(0.16, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.08);
    } catch {
      // Ignore audio policy restrictions
    }
  }, [playSound]);

  const simulateScan = useCallback(
    (code: string) => {
      const clean = code.trim();
      if (clean.length >= minCodeLength) {
        playSuccessBeep();
        setLastScannedCode(clean);
        setScanCount((count) => count + 1);
        onScanRef.current(clean);
      }
    },
    [minCodeLength, playSuccessBeep]
  );

  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      const activeElement = document.activeElement;
      const tagName = activeElement?.tagName.toLowerCase();
      const isInputFocused =
        tagName === 'input' ||
        tagName === 'textarea' ||
        tagName === 'select' ||
        Boolean((activeElement as HTMLElement | null)?.isContentEditable);

      const now = performance.now();
      const timeDiff = lastKeyTimeRef.current > 0 ? now - lastKeyTimeRef.current : Infinity;
      lastKeyTimeRef.current = now;

      if (event.key === 'Enter' || event.key === 'Tab') {
        const candidate = bufferRef.current.trim();
        const streak = rapidStreakRef.current;
        bufferRef.current = '';
        rapidStreakRef.current = 0;

        const isBurstScan = isInputFocused
          ? candidate.length >= minCodeLength && streak >= minCodeLength
          : candidate.length >= minCodeLength;

        if (isBurstScan) {
          event.preventDefault();
          event.stopPropagation();
          playSuccessBeep();
          setLastScannedCode(candidate);
          setScanCount((count) => count + 1);
          onScanRef.current(candidate);
        }
        return;
      }

      if (
        event.ctrlKey ||
        event.altKey ||
        event.metaKey ||
        event.key === 'Shift' ||
        event.key === 'Control' ||
        event.key === 'Alt' ||
        event.key === 'Meta' ||
        event.key === 'CapsLock' ||
        event.key === 'Escape' ||
        event.key.startsWith('F')
      ) {
        return;
      }

      if (event.key.length === 1) {
        if (timeDiff > maxIntervalMs || bufferRef.current.length === 0) {
          bufferRef.current = event.key;
          rapidStreakRef.current = 1;
        } else {
          bufferRef.current += event.key;
          rapidStreakRef.current += 1;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [enabled, maxIntervalMs, minCodeLength, playSuccessBeep]);

  return {
    lastScannedCode,
    scanCount,
    simulateScan,
  };
}
