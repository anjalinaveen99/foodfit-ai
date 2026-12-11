
import React from 'react';

import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';

import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { C } from '@/constants/theme';


// =====================================================
// 1. DASHBOARD NAVIGATION
// =====================================================

type AppRoute = '/home' | '/scan' | '/profile' | '/history';

// =====================================================
// 3. REUSABLE DASHBOARD CARD
// =====================================================

type DashboardCardProps = {
  title: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
  route: AppRoute;
  compact: boolean;
};

function DashboardCard({
  title,
  description,
  icon,
  route,
  compact,
}: DashboardCardProps) {
  return (
    <Pressable
      onPress={() => router.push(route)}
      style={[
        styles.dashboardCard,
        compact && styles.dashboardCardCompact,
      ]}
      accessibilityRole="button"
    >
      <View style={styles.cardIconContainer}>
        <Ionicons
          name={icon}
          size={23}
          color={C.green}
        />
      </View>

      <Text style={styles.cardTitle}>
        {title}
      </Text>

      <Text style={styles.cardDescription}>
        {description}
      </Text>

      <View style={styles.cardLinkRow}>
        <Text style={styles.cardLink}>
          Explore
        </Text>

        <Ionicons
          name="arrow-forward"
          size={16}
          color={C.green}
        />
      </View>
    </Pressable>
  );
}

// =====================================================
// 4. MAIN HOME SCREEN
// =====================================================

export default function Home() {
  const { width } = useWindowDimensions();

  const isMobile = width < 700;
  function goToScan() {
    router.push('/scan');
  }

  function goToProfile() {
    router.push('/profile');
  }

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.container}>

        {/* ===========================================
            HERO SECTION
        =========================================== */}

        <View
          style={[
            styles.hero,
            isMobile && styles.heroMobile,
          ]}
        >
          <View style={styles.heroContent}>

            <View style={styles.eyebrow}>
              <Ionicons
                name="sparkles-outline"
                size={15}
                color={C.green}
              />

              <Text style={styles.eyebrowText}>
                PERSONALIZED FOOD INTELLIGENCE
              </Text>
            </View>

            <Text
              style={[
                styles.heroTitle,
                isMobile && styles.heroTitleMobile,
              ]}
            >
              Know your food.{'\n'}
              <Text style={styles.heroTitleAccent}>
                Understand what matters to you.
              </Text>
            </Text>

            <Text style={styles.heroDescription}>
              Discover personalized insights about
              ingredients, allergens, and nutrition
              based on your saved health profile.
            </Text>

            <View style={styles.heroButtons}>

              <Pressable
                onPress={goToScan}
                style={styles.primaryButton}
                accessibilityRole="button"
              >
                <Ionicons
                  name="barcode-outline"
                  size={21}
                  color="#FFFFFF"
                />

                <Text style={styles.primaryButtonText}>
                  Scan a Product
                </Text>
              </Pressable>

              <Pressable
                onPress={goToProfile}
                style={styles.secondaryButton}
                accessibilityRole="button"
              >
                <Ionicons
                  name="person-outline"
                  size={19}
                  color={C.green}
                />

                <Text style={styles.secondaryButtonText}>
                  My Health Profile
                </Text>
              </Pressable>

            </View>

          </View>

          {/* Decorative visual element */}
          {!isMobile && (
            <View style={styles.heroIllustration}>
              <View style={styles.illustrationCircle}>
                <Image
                  source={require('../assets/grocery-basket.png')}
                  style={styles.groceryImage}
                  resizeMode="contain"
                  accessible={false}
                />
              </View>

              <View style={styles.illustrationLabel}>
                <Ionicons
                  name="shield-checkmark-outline"
                  size={19}
                  color={C.green}
                />

                <Text style={styles.illustrationText}>
                  Profile-aware insights
                </Text>
              </View>
            </View>
          )}

        </View>

        {/* ===========================================
            QUICK ACCESS SECTION
        =========================================== */}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            Your FoodFit Workspace
          </Text>

          <Text style={styles.sectionSubtitle}>
            Everything you need to make more informed
            food-label decisions.
          </Text>
        </View>

        <View
          style={[
            styles.cardGrid,
            isMobile && styles.cardGridMobile,
          ]}
        >

          <DashboardCard
            title="My Health Profile"
            description="Manage your saved conditions, allergies, medications, and dietary restrictions."
            icon="person-circle-outline"
            route="/profile"
            compact={isMobile}
          />

          <DashboardCard
            title="Scan History"
            description="Review your previously analyzed products, personalized results, and supporting evidence."
            icon="time-outline"
            route="/history"
            compact={isMobile}
          />

          <DashboardCard
            title="Product Analysis"
            description="Look up a packaged-food product and understand its ingredients and allergens."
            icon="barcode-outline"
            route="/scan"
            compact={isMobile}
          />

        </View>

        {/* ===========================================
            TRUST & EDUCATIONAL NOTICE
        =========================================== */}

        <View style={styles.trustSection}>
          <View style={styles.trustItem}>
            <Ionicons
              name="shield-checkmark-outline"
              size={19}
              color={C.green}
            />
            <Text style={styles.trustText}>
              Evidence-based rules
            </Text>
          </View>

          <View style={styles.trustItem}>
            <Ionicons
              name="person-outline"
              size={19}
              color={C.green}
            />
            <Text style={styles.trustText}>
              Personalized insights
            </Text>
          </View>

          <View style={styles.trustItem}>
            <Ionicons
              name="information-circle-outline"
              size={19}
              color={C.green}
            />
            <Text style={styles.trustText}>
              Educational decision support
            </Text>
          </View>
        </View>

        {/* ===========================================
            FOOTER
        =========================================== */}

        <Text style={styles.disclaimer}>
          FoodFit AI provides educational food-label
          decision support. It does not diagnose, treat,
          or determine whether a food is medically safe.
          Always verify the physical product label.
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
    paddingHorizontal: 20,
    paddingVertical: 24,
  },

  container: {
    width: '100%',
    maxWidth: 1180,
    alignSelf: 'center',
  },

  // Header















  // Hero
  hero: {
    backgroundColor: '#EAF5ED',
    borderRadius: 28,
    padding: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 24,
    overflow: 'hidden',
  },

  heroMobile: {
    padding: 24,
  },

  heroContent: {
    flex: 1,
  },

  eyebrow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 18,
  },

  eyebrowText: {
    color: C.green,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },

  heroTitle: {
    fontSize: 40,
    lineHeight: 49,
    fontWeight: '800',
    color: C.ink,
    maxWidth: 650,
  },

  heroTitleMobile: {
    fontSize: 30,
    lineHeight: 39,
  },

  heroTitleAccent: {
    color: C.green,
  },

  heroDescription: {
    fontSize: 16,
    lineHeight: 26,
    color: C.muted,
    maxWidth: 580,
    marginTop: 20,
  },

  heroButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 28,
  },

  primaryButton: {
    backgroundColor: C.green,
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },

  primaryButtonText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14,
  },

  secondaryButton: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#C8E4D2',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },

  secondaryButtonText: {
    color: C.green,
    fontWeight: '800',
    fontSize: 14,
  },

  heroIllustration: {
    width: 230,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
  },

  illustrationCircle: {
    width: 230,
    height: 230,
    borderRadius: 115,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },

  groceryImage: {
    width: 230,
    height: 230,
  },
  illustrationLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },

  illustrationText: {
    color: C.ink,
    fontWeight: '700',
    fontSize: 12,
  },

  // Section headings
  sectionHeader: {
    marginTop: 38,
    marginBottom: 18,
  },

  sectionTitle: {
    color: C.ink,
    fontSize: 24,
    fontWeight: '800',
  },

  sectionSubtitle: {
    color: C.muted,
    fontSize: 14,
    lineHeight: 22,
    marginTop: 7,
  },

  // Cards
  cardGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },

  cardGridMobile: {
    flexDirection: 'column',
  },

  dashboardCard: {
    flex: 1,
    minWidth: 240,
    backgroundColor: C.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.line,
    padding: 24,
  },

  dashboardCardCompact: {
    minWidth: 0,
    width: '100%',
    flex: 0,
  },

  cardIconContainer: {
    width: 48,
    height: 48,
    backgroundColor: '#EAF5ED',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },

  cardTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: C.ink,
  },

  cardDescription: {
    fontSize: 14,
    color: C.muted,
    lineHeight: 22,
    marginTop: 10,
    flexGrow: 1,
  },

  cardLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 20,
  },

  cardLink: {
    color: C.green,
    fontWeight: '800',
    fontSize: 14,
  },

  // Trust indicators
  trustSection: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 24,
    marginTop: 42,
  },

  trustItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  trustText: {
    fontSize: 13,
    color: C.muted,
    fontWeight: '600',
  },

  // Disclaimer
  disclaimer: {
    color: C.muted,
    textAlign: 'center',
    fontSize: 12,
    lineHeight: 20,
    marginTop: 28,
    marginBottom: 20,
  },

});
