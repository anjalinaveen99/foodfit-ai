
import { useCallback, useEffect, useState } from 'react';

import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { router } from 'expo-router';

import { api } from '@/services/api';
import { C } from '@/constants/theme';

// =====================================================
// 1. TYPES
// =====================================================
// A history record is saved by the FastAPI backend
// when a user performs a personalized assessment.

type HistoryTrigger = {
  type?: string;
  value?: string;
  rule_id?: string;
  source_title?: string;
  source_url?: string;
};

type HistoryRecord = {
  id: number;
  barcode?: string;
  product_name?: string;
  assessment?: string;
  confidence?: string;
  triggers?: HistoryTrigger[];
  created_at?: string;
};

// =====================================================
// 2. HELPER FUNCTIONS
// =====================================================

// Assessment colors should match the Results screen.

function getSummary(record: HistoryRecord) {
  const values = [...new Set((record.triggers || []).map(t => t.value).filter(Boolean))].join(', ');
  const allergy = (record.triggers || []).some(t => t.type === 'food_allergy');
  const reason = values ? `Reported ${allergy ? 'allergy or other concern' : 'concern'}: ${values}.` : 'Review the saved details.';
  switch (record.assessment?.toLowerCase()) {
    case 'potential concern': return { label: '! Does not match', reason, color: C.red };
    case 'consume with caution': return { label: '! Use caution', reason, color: C.amber };
    case 'suitable based on available information': return { label: '✓ Matches checked needs', reason: 'Check the package label.', color: C.blue };
    default: return { label: '? Check the label first', reason: 'Not enough information.', color: C.muted };
  }
}

// Format backend timestamps for easier reading.

function formatDate(date?: string): string {
  if (!date) {
    return 'Date unavailable';
  }

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return 'Date unavailable';
  }

  return parsed.toLocaleString();
}

// =====================================================
// 3. HISTORY SCREEN
// =====================================================

export default function History() {

  // ---------------------------------------------------
  // STATE
  // ---------------------------------------------------

  const [records, setRecords] = useState<HistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});

  // ---------------------------------------------------
  // LOAD HISTORY FROM FASTAPI
  // ---------------------------------------------------

  const loadHistory = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      // GET /history
      // Uses the authenticated user's access token.
      const response = await api.history();

      if (!Array.isArray(response)) {
        throw new Error('Unexpected history response.');
      }

      setRecords(response);

    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to load scan history.';

      setError(message);

    } finally {
      setLoading(false);
    }
  }, []);

  // Retrieve history when the page first opens.
  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  // ---------------------------------------------------
  // NAVIGATION
  // ---------------------------------------------------

  function goToScan() {
    router.push('/scan');
  }

  // =====================================================
  // 4. SCREEN USER INTERFACE
  // =====================================================

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.container}>

        {/* ---------------------------------------------
            PAGE HEADING
        --------------------------------------------- */}

        <Text style={styles.heading}>
          Scan History
        </Text>

        <Text style={styles.description}>
          See your past food scans.
        </Text>

        {/* ---------------------------------------------
            REFRESH BUTTON
        --------------------------------------------- */}

        <Pressable
          style={styles.refreshButton}
          onPress={loadHistory}
          disabled={loading}
          accessibilityRole="button"
        >
          <Text style={styles.refreshButtonText}>
            {loading ? 'Loading...' : '↻ Refresh History'}
          </Text>
        </Pressable>

        {/* ---------------------------------------------
            LOADING STATE
        --------------------------------------------- */}

        {loading && (
          <View style={styles.centeredMessage}>
            <ActivityIndicator
              size="large"
              color={C.green}
            />

            <Text style={styles.description}>
              Loading your scan history...
            </Text>
          </View>
        )}

        {/* ---------------------------------------------
            ERROR STATE
        --------------------------------------------- */}

        {!loading && !!error && (
          <View style={styles.messageCard}>

            <Text style={styles.errorText}>
              {error}
            </Text>

            <Pressable
              style={styles.primaryButton}
              onPress={loadHistory}
              accessibilityRole="button"
            >
              <Text style={styles.primaryButtonText}>
                Try Again
              </Text>
            </Pressable>

          </View>
        )}

        {/* ---------------------------------------------
            EMPTY HISTORY STATE
        --------------------------------------------- */}

        {!loading && !error && records.length === 0 && (
          <View style={styles.messageCard}>

            <Text style={styles.emptyTitle}>
              No Assessments Yet
            </Text>

            <Text style={styles.description}>
              You haven't analyzed any packaged-food
              products yet. Scan a product to see your
              personalized results here.
            </Text>

            <Pressable
              style={styles.primaryButton}
              onPress={goToScan}
              accessibilityRole="button"
            >
              <Text style={styles.primaryButtonText}>
                Scan Your First Product
              </Text>
            </Pressable>

          </View>
        )}

        {/* ---------------------------------------------
            HISTORY RECORDS
        --------------------------------------------- */}

        {!loading && !error && records.map((record) => {

          const summary = getSummary(record);

          return (
            <View
              key={record.id}
              style={styles.historyCard}
            >

              {/* Product name */}

              <Text style={styles.productName}>
                {record.product_name ||
                  record.barcode ||
                  'Unknown Product'}
              </Text>

              <Text style={[styles.detailText, { color: summary.color }]}>
                <Text style={{ fontWeight: '800' }}>{summary.label}</Text>
                {' — '}{summary.reason}
              </Text>
              <Text style={styles.dateText}>{formatDate(record.created_at)}</Text>
              <Pressable accessibilityRole="button"
                accessibilityState={{ expanded: !!expanded[record.id] }}
                onPress={() => setExpanded(prev => ({ ...prev, [record.id]: !prev[record.id] }))}
                style={{ minHeight: 44, justifyContent: 'center' }}>
                <Text style={styles.refreshButtonText}>{expanded[record.id] ? 'Hide details ▲' : 'View details ▼'}</Text>
              </Pressable>
              {expanded[record.id] && <View style={styles.triggerSection}>
                <Text style={styles.detailText}>Saved result: {record.assessment || 'Unavailable'}</Text>
                <Text style={styles.detailText}>Evidence confidence: {record.confidence || 'Unavailable'}</Text>
                <Text style={styles.detailText}>Confidence does not establish food safety.</Text>
                {!!record.barcode && <Text style={styles.detailText}>Barcode: {record.barcode}</Text>}
                {(record.triggers || []).map((trigger, index) => <Text key={index} style={styles.triggerText}>
                  {trigger.value || 'Concern'}{trigger.rule_id ? ` (${trigger.rule_id})` : ''}
                </Text>)}
              </View>}

            </View>
          );
        })}

        {/* ---------------------------------------------
            SCAN ANOTHER PRODUCT
        --------------------------------------------- */}

        {!loading && records.length > 0 && (
          <Pressable
            style={styles.primaryButton}
            onPress={goToScan}
            accessibilityRole="button"
          >
            <Text style={styles.primaryButtonText}>
              Scan Another Product
            </Text>
          </Pressable>
        )}

        {/* ---------------------------------------------
            EDUCATIONAL NOTICE
        --------------------------------------------- */}

        <Text style={styles.disclaimer}>
          Past results use your profile and label information at the time of scanning. Always check the current package label.
        </Text>

      </View>
    </ScrollView>
  );
}

// =====================================================
// 5. STYLES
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

  // Branding


  // Navigation



  // Heading
  heading: {
    fontSize: 38,
    fontWeight: '900',
    color: C.ink,
    marginTop: 18,
  },

  description: {
    color: C.muted,
    lineHeight: 22,
    marginTop: 8,
    fontSize: 14,
  },

  // Refresh
  refreshButton: {
    alignSelf: 'flex-start',
    marginTop: 20,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: C.green,
    borderRadius: 10,
  },

  refreshButtonText: {
    color: C.green,
    fontWeight: '700',
  },

  // Loading and empty states
  centeredMessage: {
    alignItems: 'center',
    padding: 35,
    marginTop: 20,
  },

  messageCard: {
    backgroundColor: C.card,
    padding: 24,
    borderRadius: 18,
    marginTop: 20,
  },

  emptyTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: C.ink,
  },

  errorText: {
    color: C.red,
    lineHeight: 22,
  },

  // History cards
  historyCard: {
    backgroundColor: C.card,
    padding: 22,
    borderRadius: 18,
    marginTop: 16,
  },

  productName: {
    fontSize: 20,
    fontWeight: '800',
    color: C.ink,
  },

  assessment: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 10,
  },

  detailText: {
    color: C.muted,
    fontSize: 14,
    marginTop: 7,
  },

  dateText: {
    color: C.muted,
    fontSize: 12,
    marginTop: 10,
  },

  // Trigger information
  triggerSection: {
    backgroundColor: C.bg,
    borderRadius: 12,
    padding: 14,
    marginTop: 16,
  },

  triggerHeading: {
    color: C.ink,
    fontWeight: '800',
    fontSize: 14,
    marginBottom: 8,
  },

  triggerText: {
    color: C.muted,
    fontSize: 13,
    lineHeight: 22,
  },

  // Primary action
  primaryButton: {
    backgroundColor: C.green,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 20,
  },

  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },

  // Disclaimer
  disclaimer: {
    color: C.muted,
    fontSize: 12,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 28,
  },

});
