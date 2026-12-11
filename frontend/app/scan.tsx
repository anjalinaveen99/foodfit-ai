
import { useCallback, useEffect, useRef, useState } from 'react';

import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import BarcodeScanner from '@/components/BarcodeScanner';

import { api } from '@/services/api';
import { C } from '@/constants/theme';

// =====================================================
// 1. TYPES
// =====================================================

type ScanMode = 'camera' | 'manual';

type Product = {
  barcode: string;
  product_name?: string;
  brands?: string;
  image_url?: string;
  ingredients_text?: string;
  allergens?: string[];
  missing_information?: string[];
};

// =====================================================
// 2. BARCODE HELPERS
// =====================================================

function normalizeBarcode(value: string): string {
  return value.replace(/\D/g, '');
}

function isValidBarcode(value: string): boolean {
  return /^\d{8,14}$/.test(value);
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Something went wrong. Please try again.';
}

// =====================================================
// 3. MAIN SCAN SCREEN
// =====================================================

export default function Scan() {
  // ---------------------------------------------------
  // STATE
  // ---------------------------------------------------

  const [mode, setMode] = useState<ScanMode>('manual');
  const [barcode, setBarcode] = useState('');
  const [product, setProduct] = useState<Product | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [cameraActive, setCameraActive] = useState(false);

  // ---------------------------------------------------
  // REFS
  // ---------------------------------------------------

  const scanLocked = useRef(false);
  const busy = useRef(false);
  const mounted = useRef(true);
  const requestId = useRef(0);

  // ---------------------------------------------------
  // CLEANUP
  // ---------------------------------------------------

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
      scanLocked.current = true;
      requestId.current += 1;
    };
  }, []);

  useFocusEffect(useCallback(() => {
    return () => {
      scanLocked.current = true;
      requestId.current += 1;
      setCameraActive(false);
    };
  }, []));

  // =====================================================
  // 4. PRODUCT LOOKUP
  // =====================================================

  async function findProduct(value: string) {
    const cleanBarcode = normalizeBarcode(value);

    if (!isValidBarcode(cleanBarcode)) {
      setError('Please enter a barcode containing 8–14 digits.');
      return;
    }

    if (busy.current) {
      return;
    }

    busy.current = true;
    const currentRequest = ++requestId.current;

    try {
      setLoading(true);
      setError('');
      setProduct(null);
      setBarcode(cleanBarcode);

      // Existing FastAPI product endpoint.
      const productData = await api.product(cleanBarcode);

      if (
        !mounted.current ||
        currentRequest !== requestId.current
      ) {
        return;
      }

      setProduct(productData);

    } catch (err: unknown) {
      if (
        mounted.current &&
        currentRequest === requestId.current
      ) {
        setError(getErrorMessage(err));
      }

    } finally {
      busy.current = false;

      if (mounted.current) {
        setLoading(false);
      }
    }
  }

  // =====================================================
  // 5. MANUAL BARCODE ENTRY
  // =====================================================

  function updateBarcode(value: string) {
    if (busy.current) {
      return;
    }

    requestId.current += 1;

    setBarcode(normalizeBarcode(value));
    setProduct(null);
    setError('');
  }

  function switchToManual() {
    scanLocked.current = true;
    setCameraActive(false);
    setMode('manual');
    setError('');
  }

  // =====================================================
  // 6. CAMERA SCANNING
  // =====================================================

  function openCamera() {
    if (busy.current) {
      return;
    }

    requestId.current += 1;

    setError('');
    setProduct(null);
    setBarcode('');

    scanLocked.current = false;

    setMode('camera');
    setCameraActive(true);
  }

  function closeCamera() {
    scanLocked.current = true;
    setCameraActive(false);
  }

  function handleBarcodeDetected(value: string) {
    if (scanLocked.current || busy.current) {
      return;
    }

    const detectedBarcode = normalizeBarcode(value);

    if (!isValidBarcode(detectedBarcode)) {
      return;
    }

    // Prevent duplicate scans.
    scanLocked.current = true;

    setCameraActive(false);
    setBarcode(detectedBarcode);

    // Automatically retrieve product details.
    void findProduct(detectedBarcode);
  }

  function handleCameraError(message: string) {
    closeCamera();

    setError(
      message ||
      'Unable to access the camera. Please use manual entry.'
    );
  }

  // =====================================================
  // 7. PERSONALIZED ASSESSMENT
  // =====================================================

  async function analyzeProduct() {
    if (!product || busy.current) {
      return;
    }

    busy.current = true;

    try {
      setLoading(true);
      setError('');

      // Existing FastAPI assessment endpoint.
      const assessment = await api.assess(product.barcode);

      if (!mounted.current) {
        return;
      }

      router.push({
        pathname: '/result',
        params: {
          data: JSON.stringify(assessment),
        },
      });

    } catch (err: unknown) {
      if (mounted.current) {
        setError(getErrorMessage(err));
      }

    } finally {
      busy.current = false;

      if (mounted.current) {
        setLoading(false);
      }
    }
  }

  // =====================================================
  // 8. NAVIGATION
  // =====================================================

  // =====================================================
  // 9. USER INTERFACE
  // =====================================================

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.container}>

        {/* PAGE HEADING */}

        <Text style={styles.heading}>
          Scan a Product
        </Text>

        <Text style={styles.description}>
          Scan a packaged-food barcode using your camera
          or enter its number manually. Both methods use
          your saved health profile for personalized analysis.
        </Text>

        {/* =============================================
            SCANNING METHOD SELECTOR
        ============================================= */}

        <View style={styles.modeSelector}>

          <Pressable
            style={[
              styles.modeButton,
              mode === 'camera' && styles.activeMode,
            ]}
            onPress={() => {
              if (mode !== 'camera' || !cameraActive) {
                openCamera();
              }
            }}
            disabled={loading}
            accessibilityRole="button"
          >
            <Ionicons
              name="camera-outline"
              size={20}
              color={mode === 'camera' ? '#FFFFFF' : C.green}
            />

            <Text
              style={[
                styles.modeText,
                mode === 'camera' && styles.activeModeText,
              ]}
            >
              Camera Scan
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.modeButton,
              mode === 'manual' && styles.activeMode,
            ]}
            onPress={switchToManual}
            accessibilityRole="button"
          >
            <Ionicons
              name="keypad-outline"
              size={20}
              color={mode === 'manual' ? '#FFFFFF' : C.green}
            />

            <Text
              style={[
                styles.modeText,
                mode === 'manual' && styles.activeModeText,
              ]}
            >
              Manual Entry
            </Text>
          </Pressable>

        </View>

        {/* =============================================
            CAMERA SCANNER
        ============================================= */}

        {mode === 'camera' && (
          <View style={styles.card}>

            <Text style={styles.sectionTitle}>
              Live Barcode Scanner
            </Text>

            {cameraActive ? (
              <>
                <BarcodeScanner
                  active={cameraActive}
                  onDetected={handleBarcodeDetected}
                  onError={handleCameraError}
                />

                <Text style={styles.cameraHint}>
                  Keep the entire barcode visible,
                  sharp, steady, and well-lit.
                </Text>

                <Pressable
                  style={styles.outlineButton}
                  onPress={closeCamera}
                  accessibilityRole="button"
                >
                  <Text style={styles.outlineButtonText}>
                    Close Camera
                  </Text>
                </Pressable>
              </>
            ) : (
              <>
                <View style={styles.cameraPlaceholder}>
                  <Ionicons
                    name="scan-outline"
                    size={52}
                    color={C.green}
                  />

                  <Text style={styles.description}>
                    Open your camera to scan a product barcode.
                  </Text>
                </View>

                <Pressable
                  style={styles.primaryButton}
                  onPress={openCamera}
                  disabled={loading}
                  accessibilityRole="button"
                >
                  <Text style={styles.primaryButtonText}>
                    Open Camera
                  </Text>
                </Pressable>
              </>
            )}

            <Pressable
              style={styles.manualFallback}
              onPress={switchToManual}
              accessibilityRole="button"
            >
              <Text style={styles.navigationText}>
                Camera taking too long? Enter Barcode Instead →
              </Text>
            </Pressable>

          </View>
        )}

        {/* =============================================
            MANUAL BARCODE ENTRY
        ============================================= */}

        {mode === 'manual' && (
          <View style={styles.card}>

            <Text style={styles.sectionTitle}>
              Enter Product Barcode
            </Text>

            <TextInput
              style={styles.input}
              value={barcode}
              onChangeText={updateBarcode}
              keyboardType="number-pad"
              placeholder="Example: 3017620422003"
              maxLength={14}
              editable={!loading}
              accessibilityLabel="Product barcode"
            />

            <Pressable
              style={[
                styles.primaryButton,
                loading && styles.disabledButton,
              ]}
              onPress={() => findProduct(barcode)}
              disabled={loading}
              accessibilityRole="button"
            >
              <Text style={styles.primaryButtonText}>
                Find Product
              </Text>
            </Pressable>

          </View>
        )}

        {/* LOADING */}

        {loading && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator
              size="large"
              color={C.green}
            />

            <Text style={styles.loadingText}>
              Processing your request...
            </Text>
          </View>
        )}

        {/* ERROR */}

        {!!error && (
          <View style={styles.errorBox}>
            <Text
              style={styles.errorText}
              accessibilityRole="alert"
            >
              {error}
            </Text>
          </View>
        )}

        {/* =============================================
            PRODUCT DETAILS
        ============================================= */}

        {product && (
          <View style={styles.productCard}>

            {/* PRODUCT IMAGE */}

            {!!product.image_url && (
              <Image
                source={{ uri: product.image_url }}
                style={styles.productImage}
                accessibilityLabel="Product image"
              />
            )}

            {/* PRODUCT NAME */}

            <Text style={styles.productLabel}>
              PRODUCT FOUND
            </Text>

            <Text style={styles.productName}>
              {product.product_name || 'Unnamed Product'}
            </Text>

            <Text style={styles.productBrand}>
              {product.brands || 'Brand unavailable'}
            </Text>

            <Text style={styles.barcodeText}>
              Barcode: {product.barcode || barcode}
            </Text>

            <View style={styles.divider} />

            {/* INGREDIENTS */}

            <Text style={styles.sectionTitle}>
              Ingredients
            </Text>

            <Text style={styles.bodyText}>
              {product.ingredients_text ||
                'Ingredient information is unavailable.'}
            </Text>

            {/* ALLERGENS */}

            <Text style={styles.sectionTitle}>
              Allergens
            </Text>

            <Text style={styles.bodyText}>
              {product.allergens?.length
                ? product.allergens.join(', ')
                : 'Allergen information is unavailable.'}
            </Text>

            {/* MISSING INFORMATION */}

            {!!product.missing_information?.length && (
              <View style={styles.warningBox}>
                <Text style={styles.warningText}>
                  Missing information:{' '}
                  {product.missing_information.join(', ')}
                </Text>
              </View>
            )}

            {/* PERSONALIZED ANALYSIS */}

            <Pressable
              style={[
                styles.primaryButton,
                loading && styles.disabledButton,
              ]}
              onPress={analyzeProduct}
              disabled={loading}
              accessibilityRole="button"
            >
              <Text style={styles.primaryButtonText}>
                Analyze for My Profile
              </Text>
            </Pressable>

            {/* SCAN AGAIN */}

            <Pressable
              style={styles.outlineButton}
              disabled={loading}
              onPress={() => {
                if (mode === 'camera') {
                  openCamera();
                } else {
                  setBarcode('');
                  setProduct(null);
                  setError('');
                }
              }}
              accessibilityRole="button"
            >
              <Text style={styles.outlineButtonText}>
                {mode === 'camera'
                  ? 'Scan Another Product'
                  : 'Enter Another Barcode'}
              </Text>
            </Pressable>

            {/* EDUCATIONAL DISCLAIMER */}

            <Text style={styles.disclaimer}>
              Product information may be incomplete or
              inaccurate. Always verify the physical
              product label. FoodFit AI provides educational
              decision support and does not determine
              whether a food is medically safe.
            </Text>

          </View>
        )}

      </View>
    </ScrollView>
  );
}

// =====================================================
// 10. STYLES
// =====================================================

const styles = StyleSheet.create({
  page: {
    backgroundColor: 'transparent',
    minHeight: '100%',
    padding: 24,
  },

  container: {
    maxWidth: 780,
    width: '100%',
    alignSelf: 'center',
    paddingBottom: 40,
  },




  navigationText: {
    color: C.green,
    fontWeight: '700',
    fontSize: 14,
  },

  heading: {
    fontSize: 36,
    fontWeight: '800',
    color: C.ink,
  },

  description: {
    color: C.muted,
    fontSize: 14,
    lineHeight: 22,
    marginTop: 10,
  },

  modeSelector: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 26,
  },

  modeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 8,
    padding: 15,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.card,
  },

  activeMode: {
    backgroundColor: C.green,
    borderColor: C.green,
  },

  modeText: {
    color: C.green,
    fontWeight: '700',
    fontSize: 14,
  },

  activeModeText: {
    color: '#FFFFFF',
  },

  card: {
    backgroundColor: C.card,
    padding: 22,
    borderRadius: 18,
    marginTop: 20,
  },

  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: C.ink,
    marginTop: 14,
    marginBottom: 8,
  },

  input: {
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 12,
    padding: 15,
    fontSize: 16,
    color: C.ink,
    backgroundColor: '#FFFFFF',
  },

  primaryButton: {
    backgroundColor: C.green,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
  },

  primaryButtonText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 15,
  },

  disabledButton: {
    opacity: 0.5,
  },

  cameraPlaceholder: {
    alignItems: 'center',
    paddingVertical: 35,
  },

  cameraHint: {
    color: C.muted,
    textAlign: 'center',
    marginTop: 14,
    lineHeight: 20,
    fontSize: 13,
  },

  outlineButton: {
    borderWidth: 1,
    borderColor: C.green,
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    marginTop: 14,
  },

  outlineButtonText: {
    color: C.green,
    fontWeight: '800',
  },

  manualFallback: {
    alignItems: 'center',
    marginTop: 22,
    padding: 8,
  },

  loadingContainer: {
    alignItems: 'center',
    padding: 22,
    gap: 10,
  },

  loadingText: {
    color: C.muted,
    fontSize: 13,
  },

  errorBox: {
    backgroundColor: C.amberSoft,
    borderRadius: 12,
    padding: 15,
    marginTop: 16,
  },

  errorText: {
    color: C.red,
    lineHeight: 21,
  },

  productCard: {
    backgroundColor: C.card,
    padding: 24,
    borderRadius: 18,
    marginTop: 20,
    marginBottom: 30,
  },

  productImage: {
    width: 140,
    height: 140,
    resizeMode: 'contain',
    alignSelf: 'center',
  },

  productLabel: {
    color: C.green,
    fontWeight: '900',
    letterSpacing: 1,
    marginTop: 12,
  },

  productName: {
    fontSize: 29,
    fontWeight: '900',
    color: C.ink,
    marginTop: 8,
  },

  productBrand: {
    color: C.muted,
    marginTop: 5,
  },

  barcodeText: {
    color: C.muted,
    fontSize: 12,
    marginTop: 8,
  },

  divider: {
    height: 1,
    backgroundColor: C.line,
    marginVertical: 18,
  },

  bodyText: {
    color: C.muted,
    lineHeight: 22,
    marginTop: 5,
  },

  warningBox: {
    backgroundColor: C.amberSoft,
    padding: 14,
    borderRadius: 12,
    marginTop: 18,
  },

  warningText: {
    color: C.amber,
    fontWeight: '700',
  },

  disclaimer: {
    color: C.muted,
    fontSize: 12,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 22,
  },
});
