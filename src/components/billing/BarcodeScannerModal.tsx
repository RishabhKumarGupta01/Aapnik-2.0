import React, { useEffect, useRef, useState } from 'react';
import { Camera, X } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Html5Qrcode } from 'html5-qrcode';

interface BarcodeScannerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onScanned: (barcode: string) => void;
}

const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({
  open,
  onOpenChange,
  onScanned,
}) => {
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const containerId = 'barcode-scanner-container';

  useEffect(() => {
    if (!open) return;

    let cancelled = false;

    const startScanner = async () => {
      try {
        setError(null);
        const scanner = new Html5Qrcode(containerId);
        scannerRef.current = scanner;

        await scanner.start(
          { facingMode: 'environment' },
          {
            fps: 10,
            qrbox: { width: 280, height: 150 },
          },
          (decodedText) => {
            if (!cancelled) {
              onScanned(decodedText);
              onOpenChange(false);
            }
          },
          () => {
            // Ignore scan failures (no barcode in frame)
          }
        );
      } catch (err: any) {
        if (!cancelled) {
          setError(
            err?.message?.includes('NotAllowedError') || err?.message?.includes('Permission')
              ? 'Camera permission denied. Please allow camera access.'
              : 'Could not start camera. Make sure your device has a camera.'
          );
        }
      }
    };

    // Small delay to let the dialog mount the container div
    const timer = setTimeout(startScanner, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (scannerRef.current) {
        scannerRef.current
          .stop()
          .then(() => scannerRef.current?.clear())
          .catch(() => {});
        scannerRef.current = null;
      }
    };
  }, [open, onScanned, onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Camera className="w-5 h-5" />
            Scan Barcode
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {error ? (
            <div className="text-center py-8 space-y-3">
              <p className="text-sm text-destructive">{error}</p>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Close
              </Button>
            </div>
          ) : (
            <>
              <div
                id={containerId}
                className="w-full rounded-lg overflow-hidden bg-muted"
                style={{ minHeight: 280 }}
              />
              <p className="text-xs text-center text-muted-foreground">
                Point your camera at a barcode to scan it
              </p>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default BarcodeScannerModal;
