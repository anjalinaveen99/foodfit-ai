
import { useEffect, useRef, useState } from 'react';

import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  BrowserMultiFormatReader,
} from '@zxing/browser';

import { C } from '@/constants/theme';

// =====================================================
// 1. COMPONENT PROPERTIES
// =====================================================

type BarcodeScannerProps = {
  active: boolean;
  onDetected: (barcode: string) => void;
  onError: (message: string) => void;
};

// =====================================================
// 2. WEB CAMERA SCANNER
// =====================================================

export default function BarcodeScanner({
  active,
  onDetected,
  onError,
}: BarcodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  // Avoid stale callback references.
  const onDetectedRef = useRef(onDetected);
  const onErrorRef = useRef(onError);

  // Prevent duplicate barcode detection.
  const scanLocked = useRef(false);

  const [starting, setStarting] = useState(true);

  // ---------------------------------------------------
  // KEEP CALLBACKS UPDATED
  // ---------------------------------------------------

  useEffect(() => {
    onDetectedRef.current = onDetected;
    onErrorRef.current = onError;
  }, [onDetected, onError]);

  // ---------------------------------------------------
  // START AND STOP ZXING CAMERA
  // ---------------------------------------------------

  useEffect(() => {
    if (!active) {
      return;
    }

    let cancelled = false;

    let scannerControls: {
      stop: () => void;
    } | null = null;

    scanLocked.current = false;

    async function startScanner() {
      try {
        setStarting(true);

        const videoElement = videoRef.current;

        if (!videoElement) {
          throw new Error(
            'Unable to initialize the camera preview.'
          );
        }

        // ZXing supports common retail barcodes,
        // including EAN-13 and UPC-A.
        const reader = new BrowserMultiFormatReader();

        const controls = await reader.decodeFromConstraints(
          {
            audio: false,

            video: {
              facingMode: {
                ideal: 'environment',
              },

              width: {
                ideal: 1280,
              },

              height: {
                ideal: 720,
              },
            },
          },

          videoElement,

          (result) => {
            if (
              cancelled ||
              scanLocked.current ||
              !result
            ) {
              return;
            }

            const barcode = result.getText().trim();

            // Only accept numeric retail barcodes.
            if (!/^\d{8,14}$/.test(barcode)) {
              return;
            }

            scanLocked.current = true;

            // Notify the existing Scan page.
            onDetectedRef.current(barcode);
          }
        );

        if (cancelled || scanLocked.current) {
          controls.stop();
          return;
        }

        scannerControls = controls;
        setStarting(false);

      } catch (error: unknown) {
        if (!cancelled) {
          setStarting(false);

          const message =
            error instanceof Error
              ? error.message
              : 'Unable to access your camera.';

          onErrorRef.current(message);
        }
      }
    }

    void startScanner();

    // -------------------------------------------------
    // CAMERA CLEANUP
    // -------------------------------------------------

    return () => {
      cancelled = true;

      scannerControls?.stop();

      // Stop any remaining camera tracks.
      const video = videoRef.current;

      const stream = video?.srcObject;

      if (stream instanceof MediaStream) {
        stream.getTracks().forEach((track) => {
          track.stop();
        });
      }

      if (video) {
        video.srcObject = null;
      }
    };
  }, [active]);

  // =====================================================
  // 3. CAMERA USER INTERFACE
  // =====================================================

  return (
    <View style={styles.container}>

      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
        }}
      />

      {/* Visual barcode scanning frame */}

      <View
        pointerEvents="none"
        style={styles.scanFrame}
      />

      {/* Camera startup indicator */}

      {starting && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator
            size="small"
            color="#FFFFFF"
          />

          <Text style={styles.loadingText}>
            Starting camera...
          </Text>
        </View>
      )}

    </View>
  );
}

// =====================================================
// 4. STYLES
// =====================================================

const styles = StyleSheet.create({
  container: {
    height: 320,
    backgroundColor: '#111111',
    borderRadius: 16,
    overflow: 'hidden',
    justifyContent: 'center',
  },

  scanFrame: {
    position: 'absolute',
    alignSelf: 'center',
    width: '80%',
    height: 140,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    borderRadius: 12,
  },

  loadingOverlay: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
  },

  loadingText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
