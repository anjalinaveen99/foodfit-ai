
import type { ComponentType } from 'react';

export type BarcodeScannerProps = {
  active: boolean;
  onDetected: (barcode: string) => void;
  onError: (message: string) => void;
};

declare const BarcodeScanner: ComponentType<BarcodeScannerProps>;

export default BarcodeScanner;
