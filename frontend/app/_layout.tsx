
import React, { useState } from 'react';

import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Modal,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';

import {
  Stack,
  router,
  usePathname,
} from 'expo-router';

import { DefaultTheme, ThemeProvider } from '@react-navigation/native';

import { Ionicons } from '@expo/vector-icons';

import {
  AuthProvider,
  useAuth,
} from '@/context/AuthContext';

import FoodFitChatbot from '@/components/FoodFitChatbot';
import FoodBackground from '@/components/FoodBackground';

import { C } from '@/constants/theme';


// =====================================================
// 1. NAVIGATION TYPES
// =====================================================

type IconName = keyof typeof Ionicons.glyphMap;

type NavigationItem = {
  label: string;
  icon: IconName;
  path: string;
};


// =====================================================
// 2. REGISTERED USER NAVIGATION
// =====================================================

const USER_NAVIGATION: NavigationItem[] = [
  {
    label: 'Home',
    icon: 'home-outline',
    path: '/home',
  },
  {
    label: 'Scan Food',
    icon: 'barcode-outline',
    path: '/scan',
  },
  {
    label: 'My Profile',
    icon: 'person-circle-outline',
    path: '/profile',
  },
  {
    label: 'History',
    icon: 'time-outline',
    path: '/history',
  },
];


// =====================================================
// 3. GUEST NAVIGATION
// =====================================================

const GUEST_NAVIGATION: NavigationItem[] = [
  {
    label: 'Family Profiles',
    icon: 'people-outline',
    path: '/guest-profile',
  },
  {
    label: 'Scan Food',
    icon: 'barcode-outline',
    path: '/guest-scan',
  },
];


// =====================================================
// 4. ACCESSIBLE NAVIGATION BUTTON
// =====================================================

function NavButton({
  label,
  icon,
  onPress,
  active = false,
  disabled = false,
  compact = false,
}: {
  label: string;
  icon: IconName;
  onPress: () => void;
  active?: boolean;
  disabled?: boolean;
  compact?: boolean;
}) {
  const [focused, setFocused] = useState(false);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{
        selected: active,
        disabled,
      }}
      disabled={disabled}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.navButton,
        compact && styles.compactButton,
        active && styles.activeButton,
        focused && styles.focusedButton,
        pressed && styles.pressedButton,
        disabled && styles.disabledButton,
      ]}
    >
      <Ionicons
        name={icon}
        size={22}
        color={active ? C.white : C.green}
      />

      <Text
        style={[
          styles.navText,
          compact && styles.compactText,
          active && styles.activeText,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}


// =====================================================
// 5. SHARED NAVIGATION BAR
// =====================================================

function FoodFitNavigation() {
  const pathname = usePathname();

  const { width } = useWindowDimensions();

  const compact = width < 850;

  const {
    ready,
    isGuest,
    isAuthenticated,
    logout,
    endGuestSession,
  } = useAuth();

  const [confirmExit, setConfirmExit] =
    useState(false);

  const [ending, setEnding] =
    useState(false);

  const [error, setError] =
    useState('');

  const publicPage =
    pathname === '/' ||
    pathname === '/login' ||
    pathname === '/register';

  const navigation = isGuest
    ? GUEST_NAVIGATION
    : USER_NAVIGATION;


  // ===================================================
  // 6. PAGE NAVIGATION
  // ===================================================

  function navigate(path: string) {
    if (ending || pathname === path) {
      return;
    }

    setError('');

    router.navigate(path as never);
  }


  // ===================================================
  // 7. BACK NAVIGATION
  // ===================================================

  function goBack() {
    if (ending) return;

    if (pathname === '/register') {
      router.replace('/login');
      return;
    }

    if (router.canGoBack()) {
      router.back();
      return;
    }

    if (isGuest) {
      router.replace('/guest-profile' as never);
      return;
    }

    if (isAuthenticated) {
      router.replace('/home');
      return;
    }

    router.replace('/login');
  }


  // ===================================================
  // 8. LOGOUT AND GUEST SESSION CLEANUP
  // ===================================================

  async function finishSession() {
    if (ending) return;

    try {
      setEnding(true);
      setError('');

      if (isGuest) {
        await endGuestSession();
      } else {
        await logout();
      }

      setConfirmExit(false);

      router.replace('/login');

    } catch (err: unknown) {

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to end the session. Please try again.'
      );

    } finally {
      setEnding(false);
    }
  }


  // ===================================================
  // 9. WAIT FOR AUTHENTICATION
  // ===================================================

  if (!ready) {
    return null;
  }


  // ===================================================
  // 10. LOGIN AND REGISTRATION NAVIGATION
  // ===================================================

  if (publicPage) {
    if (pathname !== '/register') {
      return null;
    }

    return (
      <View style={styles.navigation}>
        <View style={styles.navigationContent}>

          <Text style={styles.brand}>
            FoodFit{' '}
            <Text style={styles.brandAI}>AI</Text>
          </Text>

          <NavButton
            label="Back to Login"
            icon="arrow-back-outline"
            onPress={() => router.replace('/login')}
            compact={compact}
          />

        </View>
      </View>
    );
  }


  // ===================================================
  // 11. NO ACTIVE SESSION
  // ===================================================

  if (!isGuest && !isAuthenticated) {
    return (
      <View style={styles.navigation}>
        <View style={styles.navigationContent}>

          <Text style={styles.brand}>
            FoodFit{' '}
            <Text style={styles.brandAI}>AI</Text>
          </Text>

          <NavButton
            label="Return to Login"
            icon="log-in-outline"
            onPress={() => router.replace('/login')}
            compact={compact}
          />

        </View>
      </View>
    );
  }


  // ===================================================
  // 12. MAIN NAVIGATION
  // ===================================================

  return (
    <>
      <View style={styles.navigation}>

        <View
          style={[
            styles.navigationContent,
            compact && styles.mobileNavigation,
          ]}
        >

          {/* BRAND */}

          <View style={styles.brandContainer}>

            <Text style={styles.brand}>
              FoodFit{' '}
              <Text style={styles.brandAI}>
                AI
              </Text>
            </Text>

            {isGuest && (
              <Text style={styles.sessionText}>
                Guest session
              </Text>
            )}

          </View>


          {/* NAVIGATION BUTTONS */}

          <View
            style={[
              styles.navItems,
              compact && styles.mobileNavItems,
            ]}
          >

            <NavButton
              label="Back"
              icon="arrow-back-outline"
              onPress={goBack}
              disabled={ending}
              compact={compact}
            />

            {navigation.map(item => (
              <NavButton
                key={item.path}
                label={item.label}
                icon={item.icon}
                active={pathname === item.path}
                disabled={ending}
                compact={compact}
                onPress={() => navigate(item.path)}
              />
            ))}

            <NavButton
              label={
                isGuest
                  ? 'End Session'
                  : 'Log Out'
              }
              icon="log-out-outline"
              disabled={ending}
              compact={compact}
              onPress={() => {
                setError('');
                setConfirmExit(true);
              }}
            />

          </View>

        </View>

      </View>


      {/* =============================================
          13. LOGOUT CONFIRMATION
      ============================================= */}

      <Modal
        visible={confirmExit}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!ending) {
            setConfirmExit(false);
          }
        }}
      >
        <View style={styles.modalOverlay}>

          <View
            style={styles.modalCard}
            accessibilityViewIsModal
          >

            <Ionicons
              name="log-out-outline"
              size={38}
              color={C.green}
            />

            <Text
              accessibilityRole="header"
              style={styles.modalTitle}
            >
              {isGuest
                ? 'End guest session?'
                : 'Log out of FoodFit AI?'}
            </Text>

            <Text style={styles.modalDescription}>
              {isGuest
                ? 'Your temporary family profiles and selections will be cleared.'
                : 'You can log in again to access your saved profile.'}
            </Text>

            {!!error && (
              <Text
                accessibilityRole="alert"
                style={styles.errorText}
              >
                {error}
              </Text>
            )}

            <Pressable
              accessibilityRole="button"
              accessibilityState={{
                disabled: ending,
                busy: ending,
              }}
              disabled={ending}
              onPress={finishSession}
              style={[
                styles.confirmButton,
                ending && styles.disabledButton,
              ]}
            >
              {ending ? (
                <ActivityIndicator color={C.white} />
              ) : (
                <Text style={styles.confirmText}>
                  {isGuest
                    ? 'Yes, End Session'
                    : 'Yes, Log Out'}
                </Text>
              )}
            </Pressable>

            <NavButton
              label="Cancel"
              icon="close-outline"
              disabled={ending}
              onPress={() => {
                setConfirmExit(false);
                setError('');
              }}
            />

          </View>

        </View>
      </Modal>

    </>
  );
}


// =====================================================
// 14. ROOT APPLICATION CONTENT
// =====================================================

function ApplicationContent() {
  const pathname = usePathname();

  const {
    ready,
    isGuest,
    isAuthenticated,
  } = useAuth();

  const publicPage =
    pathname === '/' ||
    pathname === '/login' ||
    pathname === '/register';

  // Login already has its own food pattern.
  // Registration and application pages use
  // the shared background.

  const showSharedBackground =
    pathname !== '/' &&
    pathname !== '/login';

  return (
    <View style={styles.container}>

      {/* SHARED NAVIGATION */}

      <FoodFitNavigation />


      {/* APPLICATION SCREENS */}

      <View style={styles.screenContainer}>

        {/* TRANSPARENT FOOD BACKGROUND */}

        {showSharedBackground && (
          <FoodBackground />
        )}

        {/* EXISTING APPLICATION NAVIGATION */}

        <ThemeProvider value={{ ...DefaultTheme, colors: { ...DefaultTheme.colors, background: 'transparent', card: C.card, text: C.ink, primary: C.green, border: C.line } }}>
        <Stack
          screenOptions={{
            headerShown: false,

            contentStyle: {
              backgroundColor: 'transparent',
            },
          }}
        />
        </ThemeProvider>

      </View>


      {/* FLOATING FOODFIT AI ASSISTANT */}

      {ready &&
        !publicPage &&
        (isGuest || isAuthenticated) && (
          <FoodFitChatbot />
        )}

    </View>
  );
}


// =====================================================
// 15. ROOT APPLICATION LAYOUT
// =====================================================

export default function Layout() {
  return (
    <AuthProvider>
      <ApplicationContent />
    </AuthProvider>
  );
}


// =====================================================
// 16. RESPONSIVE AND ACCESSIBLE STYLES
// =====================================================

const styles = StyleSheet.create({

  container: {
    flex: 1,
    backgroundColor: C.greenSoft,
  },

  screenContainer: {
    flex: 1,
    minHeight: 0,
    position: 'relative',
    backgroundColor: C.greenSoft,
    overflow: 'hidden',
  },

  navigation: {
    width: '100%',
    backgroundColor: C.card,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
    paddingHorizontal: 16,
    paddingVertical: 10,
    zIndex: 10,
  },

  navigationContent: {
    width: '100%',
    maxWidth: 1440,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
  },

  mobileNavigation: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 8,
  },

  brandContainer: {
    justifyContent: 'center',
  },

  brand: {
    color: C.ink,
    fontSize: 28,
    fontWeight: '900',
  },

  brandAI: {
    color: C.green,
  },

  sessionText: {
    color: C.muted,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },

  navItems: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },

  mobileNavItems: {
    width: '100%',
    justifyContent: 'flex-start',
  },

  navButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: C.card,
  },

  compactButton: {
    minHeight: 48,
    paddingHorizontal: 8,
    gap: 5,
  },

  navText: {
    color: C.green,
    fontSize: 14,
    fontWeight: '700',
    flexShrink: 1,
  },

  compactText: {
    fontSize: 14,
  },

  activeButton: {
    backgroundColor: C.green,
    borderColor: C.green,
  },

  activeText: {
    color: C.white,
  },

  focusedButton: {
    borderColor: C.focus,
  },

  pressedButton: {
    opacity: 0.8,
  },

  disabledButton: {
    opacity: 0.5,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },

  modalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: C.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.line,
    padding: 24,
    gap: 14,
  },

  modalTitle: {
    color: C.ink,
    fontSize: 24,
    fontWeight: '800',
  },

  modalDescription: {
    color: C.muted,
    fontSize: 16,
    lineHeight: 24,
  },

  confirmButton: {
    minHeight: 52,
    backgroundColor: C.green,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
    marginTop: 8,
  },

  confirmText: {
    color: C.white,
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },

  errorText: {
    color: C.red,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 22,
  },

});
