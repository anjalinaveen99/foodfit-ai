
import { useEffect, useRef, useState } from 'react';

import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  CameraView,
  useCameraPermissions,
  type BarcodeScanningResult,
} from 'expo-camera';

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
// 2. NATIVE CAMERA SCANNER
// =====================================================

export default function BarcodeScanner({
  active,
  onDetected,
  onError,
}: BarcodeScannerProps) {
  const [permission, requestPermission] =
    useCameraPermissions();

  const [requestingPermission, setRequestingPermission] =
    useState(false);

  const scanLocked = useRef(false);

  const onDetectedRef = useRef(onDetected);
  const onErrorRef = useRef(onError);

  // ---------------------------------------------------
  // KEEP CALLBACKS UPDATED
  // ---------------------------------------------------

  useEffect(() => {
    onDetectedRef.current = onDetected;
    onErrorRef.current = onError;
  }, [onDetected, onError]);

  // ---------------------------------------------------
  // CAMERA PERMISSIONS
  // ---------------------------------------------------

  useEffect(() => {
    if (!active) {
      scanLocked.current = true;
      return;
    }

    let cancelled = false;

    scanLocked.current = false;

    async function checkPermission() {
      if (!permission) {
        return;
      }

      if (permission.granted) {
        return;
      }

      try {
        setRequestingPermission(true);

        const result = await requestPermission();

        if (!cancelled && !result.granted) {
          onErrorRef.current(
            'Camera permission was denied. ' +
            'Please allow camera access or use manual entry.'
          );
        }

      } catch {
        if (!cancelled) {
          onErrorRef.current(
            'Unable to request camera permission.'
          );
        }

      } finally {
        if (!cancelled) {
          setRequestingPermission(false);
        }
      }
    }

    void checkPermission();

    return () => {
      cancelled = true;
      scanLocked.current = true;
    };
  }, [active, permission?.granted]);

  // ---------------------------------------------------
  // BARCODE DETECTION
  // ---------------------------------------------------

  function handleBarcodeScanned(
    result: BarcodeScanningResult
  ) {
    if (!active || scanLocked.current) {
      return;
    }

    const barcode = result.data.trim();

    if (!/^\d{8,14}$/.test(barcode)) {
      return;
    }

    // Prevent repeated scan events.
    scanLocked.current = true;

    onDetectedRef.current(barcode);
  }

  // =====================================================
  // 3. CAMERA USER INTERFACE
  // =====================================================

  if (!permission || requestingPermission) {
    return (
      <View style={styles.messageContainer}>
        <ActivityIndicator
          size="large"
          color={C.green}
        />

        <Text style={styles.messageText}>
          Preparing camera...
        </Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.messageContainer}>
        <Text style={styles.messageText}>
          Waiting for camera permission...
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>

      <CameraView
        style={styles.camera}
        facing="back"
        active={active}
        barcodeScannerSettings={{
          barcodeTypes: [
            'ean13',
            'ean8',
            'upc_a',
            'upc_e',
            'code128',
          ],
        }}
        onBarcodeScanned={
          active ? handleBarcodeScanned : undefined
        }
      />

      <View
        pointerEvents="none"
        style={styles.scanFrame}
      />

    </View>
  );
}

// =====================================================
// 4. STYLES
// =====================================================

const styles = StyleSheet.create({
  container: {
    height: 320,
    borderRadius: 16,
    overflow: 'hidden',
    justifyContent: 'center',
  },

  camera: {
    flex: 1,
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

  messageContainer: {
    height: 260,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },

  messageText: {
    color: C.muted,
    fontSize: 14,
    textAlign: 'center',
  },
});
