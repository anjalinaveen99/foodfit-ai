
import { useEffect, useMemo, useState } from 'react';

import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { router, useLocalSearchParams } from 'expo-router';

import { api } from '@/services/api';
import { C } from '@/constants/theme';

// =====================================================
// 1. TYPES
// =====================================================

type AssessmentTrigger = {
  type?: string;
  value?: string;
  rule_id?: string;
  source_title?: string;
  source_url?: string;
};

type Product = {
  barcode?: string;
  product_name?: string;
  brands?: string;
  image_url?: string;
};

type AssessmentResult = {
  assessment?: string;
  confidence?: string;
  explanation?: string;
  triggers?: AssessmentTrigger[];
  missing_information?: string[];
  rules_applied?: string[];
  unsupported_requirements?: unknown[];
  requirement_results?: { type: string; value: unknown; status: string; reason?: string; match_type?: string }[];
  product?: Product;
};

type AlternativeProduct = {
  barcode: string;
  product_name?: string;
  brands?: string;
  image_url?: string;
  assessment?: string | null;
  confidence?: string | null;
  missing_information?: string[];
  reason?: string;
  status?: string;
  source_url?: string;
};

type AlternativesResponse = {
  alternatives?: AlternativeProduct[];
  verification_required?: AlternativeProduct[];
  message?: string;
};

// =====================================================
// 2. ASSESSMENT DISPLAY HELPERS
// =====================================================

type AssessmentDisplay = {
  title: string;
  symbol: string;
  color: string;
  background: string;
  advice: string;
};

function getAssessmentDisplay(
  assessment?: string
): AssessmentDisplay {
  switch (assessment?.toLowerCase()) {
    case 'potential concern':
      return {
        title: 'Potential concern for you',
        symbol: '!',
        color: C.red,
        background: C.redSoft,
        advice:
          'Check the physical package label. If it confirms an allergen you have, do not eat this product.',
      };

    case 'consume with caution':
      return {
        title: 'Be careful with this product',
        symbol: '!',
        color: C.amber,
        background: C.amberSoft,
        advice:
          'Review the concern below and check the package before deciding whether to eat it.',
      };

    case 'suitable based on available information':
      return {
        title: 'No concerns found in our checks',
        symbol: '✓',
        color: C.green,
        background: C.greenSoft,
        advice:
          'We did not find a matching concern in the rules we checked. This does not guarantee the product is safe for you.',
      };

    case 'insufficient information':
      return {
        title: 'Not enough information',
        symbol: '?',
        color: C.amber,
        background: C.amberSoft,
        advice:
          'We cannot assess this product reliably. Check the physical label and seek professional advice if needed.',
      };

    default:
      return {
        title: 'Assessment unavailable',
        symbol: '?',
        color: C.muted,
        background: C.bg,
        advice:
          'We could not determine a reliable result. Please try again.',
      };
  }
}

function getTriggerLabel(type?: string): string {
  switch (type) {
    case 'food_allergy':
      return 'Food allergy';
    case 'celiac':
      return 'Gluten-related concern';
    case 'medication':
      return 'Medication-related concern';
    case 'nutrient':
      return 'Nutrition concern';
    case 'doctor_restriction':
      return 'Doctor restriction';
    default:
      return 'Profile-related concern';
  }
}

function parseResult(
  data: string | string[] | undefined
): AssessmentResult | null {
  try {
    if (!data) return null;

    const raw = Array.isArray(data) ? data[0] : data;
    const parsed = JSON.parse(raw);

    if (
      !parsed ||
      typeof parsed !== 'object' ||
      typeof parsed.assessment !== 'string' ||
      !parsed.product
    ) {
      return null;
    }

    return parsed as AssessmentResult;
  } catch {
    return null;
  }
}

function getSummary(result: AssessmentResult) {
  const checks = result.requirement_results || [];
  const triggers = result.triggers || [];
  const allergies = triggers.filter(t => t.type === 'food_allergy');
  const names = [...new Set(allergies.map(t => t.value).filter(Boolean))].join(', ');
  const incomplete = !!result.missing_information?.length || !!result.unsupported_requirements?.length || checks.some(c => ['missing', 'unsupported', 'no_match_unconfirmed'].includes(c.status)) || /checks remain incomplete/i.test(result.explanation || '');
  const suffix = incomplete ? ' Some checks are not finished.' : '';
  if (result.assessment === 'Potential concern' || allergies.length || checks.some(c => c.status === 'conflict' || (c.status === 'possible_conflict' && c.match_type !== 'condition_caution'))) {
    return { title: 'Does not match', reason: (names ? `The product lists ${names}; avoid if allergic.` : 'Profile conflict detected; check details before consuming.') + suffix, display: getAssessmentDisplay('Potential concern') };
  }
  const caution = checks.find(c => c.status === 'limit_exceeded' || c.match_type === 'minimum_not_met' || c.match_type === 'condition_caution');
  if (result.assessment === 'Consume with caution' || caution) {
    const name = typeof caution?.value === 'string' ? caution.value : '';
    return { title: 'Be careful', reason: (name ? `${name}: ${caution?.match_type === 'minimum_not_met' ? 'below saved target' : caution?.status === 'limit_exceeded' ? 'above saved limit' : 'dietary concern'}.` : 'Dietary or nutrition concern; review details.') + suffix, display: getAssessmentDisplay('Consume with caution') };
  }
  if (incomplete || result.assessment !== 'Suitable based on available information') return { title: 'Check the label first', reason: 'We could not check everything.', display: getAssessmentDisplay('Insufficient information') };
  return { title: 'Matches checked requirements', reason: 'Verify the package label.', display: getAssessmentDisplay(result.assessment) };
}

// =====================================================
// 3. ALTERNATIVE PRODUCT CARD
// =====================================================

function AlternativeCard({
  item,
  requiresVerification,
}: {
  item: AlternativeProduct;
  requiresVerification: boolean;
}) {
  const incomplete = requiresVerification || !!item.missing_information?.length || item.assessment === 'Insufficient information';
  const conflict = item.assessment === 'Potential concern';
  const caution = item.assessment === 'Consume with caution';
  const label = conflict ? 'Does not match' : caution ? 'Use caution' : incomplete ? 'Needs verification' : item.assessment === 'Suitable based on available information' ? 'Matches checked requirements' : 'Comparison only';
  const color = conflict ? C.red : caution ? C.amber : C.blue;
  const rawReason = (item.reason || 'Verify the package label.').trim();
  const reportedIncomplete = /some checks remain incomplete|checks incomplete/i.test(rawReason);
  const shortReason = rawReason
    .replace(/(\d+(?:\.\d+)?%\s+(?:less|more)\s+[^:]+):\s*\d+(?:\.\d+)?\s+to\s+\d+(?:\.\d+)?\s+[^.]+\./gi, '$1.')
    .replace(/Saved goal still not met\./gi, 'Goal not met.')
    .replace(/\s*Some checks remain incomplete\./gi, '')
    .replace(/\s*Checks incomplete\./gi, '')
    .trim();
  const reason = shortReason || 'Verify the package label.';
  return (
    <View style={styles.alternativeCard}>
      <View style={styles.alternativeHeader}>
        {item.image_url ? <Image source={{ uri: item.image_url }} style={styles.alternativeImage} resizeMode="contain" /> : <View style={styles.imagePlaceholder}><Text style={styles.placeholderText}>No image</Text></View>}
        <View style={styles.alternativeInfo}>
          <Text style={styles.alternativeName}>{item.product_name || 'Unnamed product'}</Text>
          <Text style={styles.bodyText}><Text style={{ color, fontWeight: '700' }}>{label}</Text> — {reason}{incomplete || reportedIncomplete ? ' Checks incomplete.' : ''}</Text>
        </View>
      </View>
    </View>
  );
}

// =====================================================
// 4. MAIN RESULTS SCREEN
// =====================================================

export default function Result() {
  const { data } = useLocalSearchParams<{
    data?: string;
  }>();

  const result = useMemo(
    () => parseResult(data),
    [data]
  );

  const barcode = result?.product?.barcode;

  const summary = result ? getSummary(result) : null;
  const display = summary?.display || getAssessmentDisplay();
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [technicalOpen, setTechnicalOpen] = useState(false);
  const [searchRequested, setSearchRequested] = useState(false);
  useEffect(() => { setDetailsOpen(false); setSearchRequested(false); }, [result]);

  const [alternatives, setAlternatives] = useState<
    AlternativeProduct[]
  >([]);

  const [
    verificationRequired,
    setVerificationRequired,
  ] = useState<AlternativeProduct[]>([]);

  const [loadingAlternatives, setLoadingAlternatives] =
    useState(false);



  const [alternativesError, setAlternativesError] =
    useState('');

  // ---------------------------------------------------
  // LOAD REAL ALTERNATIVE PRODUCTS
  // ---------------------------------------------------

  useEffect(() => {
    let active = true;

    setAlternatives([]);
    setVerificationRequired([]);

    setAlternativesError('');

    if (!result || !barcode || !searchRequested) {
      setLoadingAlternatives(false);

      return () => {
        active = false;
      };
    }

    async function loadAlternatives() {
      setLoadingAlternatives(true);

      try {
        const response = (
          await api.alternatives(barcode as string)
        ) as AlternativesResponse;

        if (!active) return;

        setAlternatives(
          Array.isArray(response.alternatives)
            ? response.alternatives.slice(0, 3)
            : []
        );

        setVerificationRequired(
          Array.isArray(response.verification_required)
            ? response.verification_required.slice(0, 3)
            : []
        );


      } catch (error: unknown) {
        if (!active) return;

        setAlternativesError(
          error instanceof Error
            ? error.message
            : 'Alternative products are unavailable.'
        );
      } finally {
        if (active) {
          setLoadingAlternatives(false);
        }
      }
    }

    void loadAlternatives();

    return () => {
      active = false;
    };
  }, [result, barcode, searchRequested]);

  // ---------------------------------------------------
  // NAVIGATION
  // ---------------------------------------------------

  function scanAgain() {
    router.replace('/scan');
  }

  async function openEvidence(url?: string) {
    if (!url || !url.startsWith('https://')) return;

    try {
      await Linking.openURL(url);
    } catch {
      // Avoid interrupting the results screen.
    }
  }

  // =====================================================
  // 5. SCREEN LAYOUT
  // =====================================================

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.container}>

        {!result ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>
              Result unavailable
            </Text>

            <Text style={styles.bodyText}>
              We could not load your product assessment.
              Please scan the product again.
            </Text>

            <Pressable
              style={styles.primaryButton}
              onPress={scanAgain}
            >
              <Text style={styles.primaryButtonText}>
                Return to Scan
              </Text>
            </Pressable>
          </View>
        ) : (
          <>

            {/* PRODUCT SUMMARY */}

            <View style={styles.card}>
              <Text style={styles.eyebrow}>
                YOUR FOOD SCAN RESULT
              </Text>

              <View style={styles.productRow}>
                {!!result.product?.image_url && (
                  <Image
                    source={{
                      uri: result.product.image_url,
                    }}
                    style={styles.productImage}
                    resizeMode="contain"
                  />
                )}

                <View style={styles.productInfo}>
                  <Text style={styles.productName}>
                    {result.product?.product_name ||
                      'Unnamed product'}
                  </Text>

                  {!!result.product?.brands && (
                    <Text style={styles.secondaryText}>
                      {result.product.brands}
                    </Text>
                  )}
                </View>
              </View>
            </View>

            {/* MAIN ASSESSMENT */}

            <View
              style={[
                styles.resultCard,
                { backgroundColor: display.background },
              ]}
            >
              <Text accessibilityRole="header" style={[styles.mainText, { color: display.color, marginTop: 0 }]}>
                <Text style={{ fontWeight: '800' }}>{display.symbol} {summary?.title}</Text> — {summary?.reason}
              </Text>
            </View>

            <Pressable accessibilityRole="button" accessibilityState={{ expanded: detailsOpen }} onPress={() => setDetailsOpen(v => !v)} style={styles.card}>
              <Text style={styles.detailValue}>{detailsOpen ? 'Hide details' : 'Why this result?'} {detailsOpen ? '▲' : '▼'}</Text>
            </Pressable>
            {detailsOpen && <View style={styles.card}>
              <Text style={styles.sectionTitle}>What we found</Text>
              <Text style={styles.bodyText}>{summary?.reason}</Text>
              {!!result.missing_information?.length && <Text style={styles.warningText}>Some label information is missing. Check the package.</Text>}
              {!!result.unsupported_requirements?.length && <Text style={styles.warningText}>Some of your needs cannot be checked yet.</Text>}
              {(result.triggers || []).filter(t => t.source_title && t.source_url?.startsWith('https://')).map((t, i) => (
                <Pressable key={i} accessibilityRole="link" onPress={() => openEvidence(t.source_url)} style={styles.linkButton}><Text style={styles.linkText}>{t.source_title}</Text></Pressable>
              ))}
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: technicalOpen }} onPress={() => setTechnicalOpen(v => !v)} style={styles.linkButton}><Text style={styles.linkText}>{technicalOpen ? 'Hide' : 'Show'} technical details</Text></Pressable>
            {/* MORE DETAILS */}

            {technicalOpen && <View style={styles.card}>
              <Text style={styles.sectionTitle}>
                More Details
              </Text>

              <Text style={styles.detailLabel}>
                Assessment
              </Text>

              <Text style={styles.detailValue}>
                {result.assessment}
              </Text>

              <Text style={styles.detailLabel}>
                Confidence
              </Text>

              <Text style={styles.detailValue}>
                {result.confidence || 'Unavailable'}
              </Text>

              <Text style={styles.noticeText}>
                Confidence describes the assessment
                evidence. It does not mean a product
                is safe to eat.
              </Text>

              {!!result.triggers?.length && (
                <>
                  <Text style={styles.subsectionTitle}>
                    Detected Concerns
                  </Text>

                  {result.triggers.map(
                    (trigger, index) => (
                      <View
                        key={`${trigger.rule_id}-${index}`}
                        style={styles.triggerCard}
                      >
                        <Text style={styles.triggerName}>
                          {getTriggerLabel(trigger.type)}
                          {trigger.value
                            ? `: ${trigger.value}`
                            : ''}
                        </Text>

                        {!!trigger.rule_id && (
                          <Text style={styles.bodyText}>
                            Rule: {trigger.rule_id}
                          </Text>
                        )}

                        {!!trigger.source_title && (
                          <Pressable
                            onPress={() =>
                              openEvidence(
                                trigger.source_url
                              )
                            }
                          >
                            <Text style={styles.linkText}>
                              {trigger.source_title}
                            </Text>
                          </Pressable>
                        )}
                      </View>
                    )
                  )}
                </>
              )}

              {!!result.missing_information?.length && (
                <>
                  <Text style={styles.subsectionTitle}>
                    Missing Information
                  </Text>

                  <Text style={styles.warningText}>
                    {result.missing_information.join(', ')}
                  </Text>
                </>
              )}

              {!!result.explanation && (
                <>
                  <Text style={styles.subsectionTitle}>
                    Full Explanation
                  </Text>

                  <Text style={styles.bodyText}>
                    {result.explanation}
                  </Text>
                </>
              )}
            </View>}

            </View>}

            <Pressable accessibilityRole="button" accessibilityState={{ disabled: loadingAlternatives }} disabled={loadingAlternatives} onPress={() => setSearchRequested(true)} style={styles.primaryButton}>
              <Text style={styles.primaryButtonText}>{loadingAlternatives ? 'Finding Alternatives...' : 'Find Better Alternatives'}</Text>
            </Pressable>

            {/* ALTERNATIVE PRODUCTS */}

            {searchRequested && <View style={styles.card}>
              <Text style={styles.sectionTitle}>
                Other Products to Compare
              </Text>

              {loadingAlternatives ? (
                <View style={styles.loading}>
                  <ActivityIndicator
                    size="large"
                    color={C.green}
                  />

                  <Text style={styles.bodyText}>
                    Looking for other products...
                  </Text>
                </View>
              ) : alternativesError ? (
                <Text style={styles.warningText}>
                  We couldn't load other products right now.
                  You can still use your scan result.
                </Text>
              ) : (
                <>

                  {alternatives.map((item) => (
                    <AlternativeCard
                      key={item.barcode}
                      item={item}
                      requiresVerification={false}
                    />
                  ))}

                  {verificationRequired.map((item) => (
                    <AlternativeCard
                      key={`verify-${item.barcode}`}
                      item={item}
                      requiresVerification
                    />
                  ))}

                  {alternatives.length === 0 &&
                    verificationRequired.length === 0 && (
                      <Text style={styles.bodyText}>
                        No comparable products were found
                        with enough information right now.
                      </Text>
                    )}

                </>
              )}

              <Text style={styles.warningText}>
                These are comparison candidates, not
                guaranteed allergy-safe alternatives.
                Always check the current package label
                and possible cross-contact warnings.
              </Text>
            </View>}

            <Text style={styles.noticeText}>Educational guidance, not medical advice. Always check the package label.</Text>

            {/* SCAN AGAIN */}

            <Pressable
              style={styles.primaryButton}
              onPress={scanAgain}
              accessibilityRole="button"
            >
              <Text style={styles.primaryButtonText}>
                Scan Another Product
              </Text>
            </Pressable>

          </>
        )}
      </View>
    </ScrollView>
  );
}

// =====================================================
// 6. STYLES
// =====================================================

const styles = StyleSheet.create({
  page: {
    backgroundColor: 'transparent',
    minHeight: '100%',
    padding: 28,
  },

  container: {
    maxWidth: 760,
    width: '100%',
    alignSelf: 'center',
    paddingBottom: 30,
  },





  card: {
    backgroundColor: C.card,
    padding: 24,
    borderRadius: 18,
    marginTop: 16,
  },

  eyebrow: {
    color: C.muted,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 14,
  },

  productRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },

  productImage: {
    width: 100,
    height: 100,
  },

  productInfo: {
    flex: 1,
  },

  productName: {
    color: C.ink,
    fontSize: 26,
    fontWeight: '900',
  },

  secondaryText: {
    color: C.muted,
    fontSize: 14,
    marginTop: 5,
  },

  resultCard: {
    padding: 24,
    borderRadius: 18,
    marginTop: 16,
  },

  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },

  statusSymbol: {
    width: 42,
    height: 42,
    borderWidth: 2,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },

  statusSymbolText: {
    fontSize: 23,
    fontWeight: '900',
  },

  resultTitle: {
    flex: 1,
    fontSize: 22,
    fontWeight: '900',
  },

  questionTitle: {
    color: C.ink,
    fontSize: 18,
    fontWeight: '800',
    marginTop: 20,
  },

  mainText: {
    color: C.ink,
    fontSize: 16,
    lineHeight: 25,
    marginTop: 8,
  },

  resultDivider: {
    height: 1,
    backgroundColor: C.line,
    marginTop: 20,
  },

  sectionTitle: {
    color: C.ink,
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 8,
  },

  subsectionTitle: {
    color: C.ink,
    fontSize: 17,
    fontWeight: '800',
    marginTop: 20,
  },

  bodyText: {
    color: C.muted,
    fontSize: 14,
    lineHeight: 22,
    marginTop: 8,
  },

  loading: {
    alignItems: 'center',
    paddingVertical: 22,
  },

  alternativeCard: {
    backgroundColor: C.bg,
    borderRadius: 14,
    padding: 16,
    marginTop: 14,
  },

  alternativeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },

  alternativeImage: {
    width: 90,
    height: 90,
  },

  imagePlaceholder: {
    width: 90,
    height: 90,
    backgroundColor: C.line,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },

  placeholderText: {
    color: C.muted,
    fontSize: 12,
  },

  alternativeInfo: {
    flex: 1,
  },

  alternativeName: {
    color: C.ink,
    fontSize: 18,
    fontWeight: '800',
  },

  barcodeText: {
    color: C.muted,
    fontSize: 12,
    marginTop: 6,
  },

  verificationText: {
    color: C.amber,
    fontSize: 13,
    fontWeight: '800',
    marginTop: 8,
  },

  warningText: {
    color: C.amber,
    fontSize: 13,
    lineHeight: 20,
    marginTop: 14,
  },

  noticeText: {
    color: C.muted,
    fontSize: 13,
    lineHeight: 20,
    marginTop: 12,
  },

  detailLabel: {
    color: C.muted,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 14,
  },

  detailValue: {
    color: C.ink,
    fontSize: 15,
    fontWeight: '800',
    marginTop: 4,
  },

  triggerCard: {
    backgroundColor: C.bg,
    padding: 14,
    borderRadius: 12,
    marginTop: 10,
  },

  triggerName: {
    color: C.ink,
    fontSize: 15,
    fontWeight: '800',
  },

  linkButton: {
    paddingVertical: 10,
  },

  linkText: {
    color: C.blue,
    fontSize: 14,
    fontWeight: '700',
    textDecorationLine: 'underline',
    marginTop: 8,
  },

  primaryButton: {
    backgroundColor: C.green,
    padding: 17,
    borderRadius: 13,
    alignItems: 'center',
    marginTop: 20,
  },

  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
});
