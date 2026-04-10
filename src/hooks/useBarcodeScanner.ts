import { useEffect, useRef, useCallback } from 'react';

/**
 * Listens for rapid keyboard input from USB/Bluetooth barcode scanners.
 * Scanners typically "type" the barcode and press Enter within ~100ms.
 */
export const useBarcodeScanner = (
  onScan: (barcode: string) => void,
  enabled: boolean = true
) => {
  const bufferRef = useRef('');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (!enabled) return;

      // Ignore if user is typing in an input/textarea
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.key === 'Enter') {
        // Scanner finished — check if we have a buffered barcode
        if (bufferRef.current.length >= 3) {
          onScan(bufferRef.current);
        }
        bufferRef.current = '';
        if (timerRef.current) clearTimeout(timerRef.current);
        return;
      }

      // Only accept printable characters
      if (e.key.length === 1) {
        bufferRef.current += e.key;

        // Reset buffer after 200ms of inactivity (not a scanner)
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => {
          bufferRef.current = '';
        }, 200);
      }
    },
    [onScan, enabled]
  );

  useEffect(() => {
    if (!enabled) return;
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [handleKeyDown, enabled]);
};
