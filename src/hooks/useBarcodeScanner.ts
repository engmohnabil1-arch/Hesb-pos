import { useEffect, useRef, useState, useCallback } from 'react';

export interface UseBarcodeScannerOptions {
  onScan: (barcode: string) => void;
  enabled?: boolean;
  maxIntervalMs?: number;
  minCodeLength?: number;
  playSound?: boolean;
}

/**
 * High-performance hardware barcode scanner hook.
 * Handles USB/Bluetooth laser scanners running in Keyboard Wedge mode.
 * Distinguishes scanner input (< 40ms burst interval) from human keyboard typing (> 60ms).
 */
export function useBarcodeScanner({
  onScan,
  enabled = true,
  maxIntervalMs = 45,
  minCodeLength = 3,
  playSound = true,
}: UseBarcodeScannerOptions) {
  const [lastScannedCode, setLastScannedCode] = useState<string>('');
  const [scanCount, setScanCount] = useState<number>(0);
  const bufferRef = useRef<string>('');
  const lastKeyTimeRef = useRef<number>(0);

  const playSuccessBeep = useCallback(() => {
    if (!playSound) return;
    try {
      if (typeof window !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate?.(40);
      }
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1760, ctx.currentTime); // High pitch crisp retail beep A6
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.08);
    } catch {
      // Audio autoplay policy fallback
    }
  }, [playSound]);

  const simulateScan = useCallback(
    (code: string) => {
      const clean = code.trim();
      if (clean.length >= minCodeLength) {
        playSuccessBeep();
        setLastScannedCode(clean);
        setScanCount((c) => c + 1);
        onScan(clean);
      }
    },
    [minCodeLength, onScan, playSuccessBeep]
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
        (activeElement as HTMLElement)?.isContentEditable;

      const now = Date.now();
      const timeDiff = now - lastKeyTimeRef.current;
      lastKeyTimeRef.current = now;

      // Enter key indicates end of barcode sequence in standard scanners
      if (event.key === 'Enter') {
        const candidate = bufferRef.current.trim();
        bufferRef.current = '';

        if (candidate.length >= minCodeLength) {
          // Scanner burst detected
          event.preventDefault();
          event.stopPropagation();
          playSuccessBeep();
          setLastScannedCode(candidate);
          setScanCount((c) => c + 1);
          onScan(candidate);
        }
        return;
      }

      // Ignore special modifier keys
      if (
        event.key === 'Shift' ||
        event.key === 'Control' ||
        event.key === 'Alt' ||
        event.key === 'Meta' ||
        event.key === 'CapsLock' ||
        event.key === 'Tab' ||
        event.key.startsWith('F')
      ) {
        return;
      }

      // If key is printable character (length 1)
      if (event.key.length === 1) {
        // If interval is longer than scanner threshold, reset buffer (it's human typing)
        if (timeDiff > maxIntervalMs) {
          bufferRef.current = '';
        }

        // If user is focused on an input and typing slowly, don't intercept
        if (isInputFocused && timeDiff > maxIntervalMs) {
          return;
        }

        bufferRef.current += event.key;
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [enabled, maxIntervalMs, minCodeLength, onScan, playSuccessBeep]);

  return {
    lastScannedCode,
    scanCount,
    simulateScan,
  };
}
