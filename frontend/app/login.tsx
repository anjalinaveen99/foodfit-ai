
/**
 * FoodFit AI - Accessible Login and Guest Access
 *
 * Supports:
 * - Responsive laptop and mobile layouts
 * - Email/password authentication
 * - Temporary guest sessions
 * - Accessible form controls
 * - Password visibility
 * - Field validation
 */

import { useState } from 'react';

import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';

import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/AuthContext';

import {
  C,
  BREAKPOINTS,
  LAYOUT,
  FONT,
  SPACE,
} from '@/constants/theme';


// =====================================================
// 1. APPLICATION FEATURES
// =====================================================

const FEATURES = [
  'Personalized food-label assessments',
  'Individual and family health profiles',
  'Understand ingredients and allergens',
  'Explore alternative food products',
  'Accessible and easy to use',
];


// =====================================================
// 2. LOGIN SCREEN
// =====================================================


const FOOD_PATTERN = [
  { name: 'nutrition-outline', x: 8, y: 9, size: 64, angle: -24 },
  { name: 'leaf-outline', x: 78, y: 6, size: 76, angle: 25 },
  { name: 'pizza-outline', x: 44, y: 23, size: 58, angle: -18 },
  { name: 'cafe-outline', x: 90, y: 38, size: 65, angle: 18 },
  { name: 'ice-cream-outline', x: 4, y: 48, size: 70, angle: -20 },
  { name: 'nutrition-outline', x: 67, y: 58, size: 82, angle: 30 },
  { name: 'leaf-outline', x: 20, y: 76, size: 70, angle: -30 },
  { name: 'restaurant-outline', x: 87, y: 85, size: 64, angle: 20 },
] as const;

function FoodPattern({ light = false }: { light?: boolean }) {
  return (
    <View pointerEvents="none" accessible={false}
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={s.pattern}>
      {FOOD_PATTERN.map((item, index) => (
        <View key={index} style={{ position: 'absolute',
          left: `${item.x}%`, top: `${item.y}%`,
          transform: [{ rotate: `${item.angle}deg` }] }}>
          <Ionicons name={item.name} size={item.size}
            color={light ? C.white : C.green} />
        </View>
      ))}
    </View>
  );
}

export default function Login() {

  const { width } = useWindowDimensions();

  const isDesktop =
    width >= BREAKPOINTS.laptop;

  const {
    login,
    continueAsGuest,
    ready,
  } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [showPassword, setShowPassword] =
    useState(false);

  const [emailError, setEmailError] =
    useState('');

  const [passwordError, setPasswordError] =
    useState('');

  const [err, setErr] = useState('');

  const [loading, setLoading] =
    useState(false);

  const [guestLoading, setGuestLoading] =
    useState(false);

  const [focused, setFocused] =
    useState('');

  const busy = loading || guestLoading || !ready;


  // ===================================================
  // 3. VALIDATE LOGIN DETAILS
  // ===================================================

  function validate(): boolean {

    let valid = true;

    setEmailError('');
    setPasswordError('');
    setErr('');

    if (!email.trim()) {

      setEmailError(
        'Please enter your email address.'
      );

      valid = false;

    } else if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        email.trim()
      )
    ) {

      setEmailError(
        'Please enter a valid email address.'
      );

      valid = false;
    }

    if (!password) {

      setPasswordError(
        'Please enter your password.'
      );

      valid = false;
    }

    return valid;
  }


  // ===================================================
  // 4. EMAIL/PASSWORD LOGIN
  // ===================================================

  async function handleLogin() {

    if (busy) return;

    if (!validate()) return;

    try {

      setLoading(true);
      setErr('');

      await login(
        email.trim().toLowerCase(),
        password
      );

      router.replace('/home');

    } catch (error: unknown) {

      setErr(
        error instanceof Error
          ? error.message
          : 'Unable to log in. Please try again.'
      );

    } finally {

      setLoading(false);

    }
  }


  // ===================================================
  // 5. CONTINUE AS GUEST
  // ===================================================

  async function handleGuest() {

    if (busy) return;

    try {

      setGuestLoading(true);
      setErr('');

      setEmailError('');
      setPasswordError('');

      await continueAsGuest();

      setEmail('');
      setPassword('');

      router.replace('/guest-profile' as never);

    } catch (error: unknown) {

      setErr(
        error instanceof Error
          ? error.message
          : 'Unable to start guest session.'
      );

    } finally {

      setGuestLoading(false);

    }
  }


  // ===================================================
  // 6. SCREEN LAYOUT
  // ===================================================

  return (

    <ScrollView

      style={s.page}

      contentContainerStyle={[
        s.pageContent,
        {
          padding: isDesktop
            ? LAYOUT.desktopPadding
            : LAYOUT.mobilePadding,
        },
      ]}

      keyboardShouldPersistTaps="handled"

    >

      <FoodPattern />
      <View
        style={[
          s.container,
          isDesktop
            ? s.desktopContainer
            : s.mobileContainer,
        ]}
      >

        {/* ============================================
            LEFT PANEL - BRANDING
        ============================================= */}

        <View
          style={[
            s.brandPanel,
            isDesktop
              ? s.desktopBrandPanel
              : s.mobileBrandPanel,
          ]}
        >

          <FoodPattern light />
          <Text
            accessibilityRole="header"
            style={[s.brand, { fontSize: isDesktop ? 52 : 40 }]}
          >
            FoodFit AI
          </Text>

          <Text
            style={[
              s.brandHeading,
              {
                fontSize: isDesktop
                  ? 26
                  : 22,
              },
            ]}
          >
            Scan once. Check your whole family.
          </Text>

          <Text style={s.brandDescription}>
            Scan. Compare. Decide.
            Understand food labels for your personal needs.
          </Text>

          {isDesktop && (

            <View style={s.featureList}>

              {FEATURES.map((feature) => (

                <View
                  key={feature}
                  style={s.featureRow}
                  accessible
                  accessibilityLabel={feature}
                >

                  <View style={s.checkCircle}>

                    <Text style={s.checkText}>
                      ✓
                    </Text>

                  </View>

                  <Text style={s.featureText}>
                    {feature}
                  </Text>

                </View>

              ))}

            </View>

          )}

          <Text style={s.brandTagline}>
            Your food. Your family. Your choices.
          </Text>

        </View>


        {/* ============================================
            RIGHT PANEL - LOGIN FORM
        ============================================= */}

        <View
          style={[
            s.formPanel,
            {
              padding: isDesktop ? 32 : 24,
            },
          ]}
        >

          <Text
            accessibilityRole="header"
            style={s.heading}
          >
            Welcome back
          </Text>

          <Text style={s.description}>
            Log in to your account or continue
            as a guest.
          </Text>


          {/* EMAIL ADDRESS */}

          <Text style={s.label}>
            Email address
          </Text>

          <TextInput
            style={[
              s.input,
              !!emailError && s.errorInput,
              focused === 'email' && s.focusedInput,
            ]}
            placeholder="Enter your email"
            placeholderTextColor={C.muted}
            accessibilityLabel="Email address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            keyboardType="email-address"
            value={email}
            editable={!busy}
            onFocus={() => setFocused('email')}
            onBlur={() => setFocused('')}
            onChangeText={(value) => {
              setEmail(value);
              setEmailError('');
              setErr('');
            }}
          />

          {!!emailError && (

            <Text
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={s.fieldError}
            >
              Error: {emailError}
            </Text>

          )}


          {/* PASSWORD */}

          <Text style={s.label}>
            Password
          </Text>

          <View
            style={[
              s.passwordContainer,
              !!passwordError && s.errorInput,
              focused === 'password' &&
                s.focusedInput,
            ]}
          >

            <TextInput
              style={s.passwordInput}
              placeholder="Enter your password"
              placeholderTextColor={C.muted}
              accessibilityLabel="Password"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="current-password"
              secureTextEntry={!showPassword}
              value={password}
              editable={!busy}
              onFocus={() =>
                setFocused('password')
              }
              onBlur={() => setFocused('')}
              onChangeText={(value) => {
                setPassword(value);
                setPasswordError('');
                setErr('');
              }}
              onSubmitEditing={handleLogin}
              returnKeyType="go"
            />

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                showPassword
                  ? 'Hide password'
                  : 'Show password'
              }
              onPress={() =>
                setShowPassword((previous) =>
                  !previous
                )
              }
              onFocus={() =>
                setFocused('toggle')
              }
              onBlur={() => setFocused('')}
              style={[
                s.passwordToggle,
                focused === 'toggle' &&
                  s.focusRing,
              ]}
            >

              <Text style={s.toggleText}>
                {showPassword ? 'Hide' : 'Show'}
              </Text>

            </Pressable>

          </View>

          {!!passwordError && (

            <Text
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={s.fieldError}
            >
              Error: {passwordError}
            </Text>

          )}


          {/* ERROR MESSAGE */}

          {!!err && (

            <View style={s.errorBox}>

              <Text
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                style={s.errorMessage}
              >
                Error: {err}
              </Text>

            </View>

          )}


          {/* LOGIN BUTTON */}

          <Pressable

            accessibilityRole="button"

            accessibilityState={{
              disabled: busy,
              busy: loading,
            }}

            disabled={busy}

            onPress={handleLogin}

            onFocus={() => setFocused('login')}

            onBlur={() => setFocused('')}

            style={({ pressed }) => [
              s.loginButton,
              focused === 'login' &&
                s.primaryFocus,
              pressed && s.pressedButton,
              busy && s.disabledButton,
            ]}

          >

            {loading ? (

              <View style={s.loadingRow}>

                <ActivityIndicator
                  color={C.white}
                />

                <Text style={s.buttonText}>
                  Signing in...
                </Text>

              </View>

            ) : (

              <Text style={s.buttonText}>
                Log In
              </Text>

            )}

          </Pressable>


          {/* CREATE ACCOUNT */}

          <Pressable

            accessibilityRole="link"

            disabled={busy}

            onPress={() =>
              router.push('/register')
            }

            onFocus={() =>
              setFocused('register')
            }

            onBlur={() => setFocused('')}

            style={[
              s.registerButton,
              focused === 'register' &&
                s.focusRing,
            ]}

          >

            <Text style={s.registerText}>
              New here? Create an account
            </Text>

          </Pressable>


          {/* ==========================================
              GUEST ACCESS
          =========================================== */}

          <View style={s.dividerRow}>

            <View style={s.dividerLine} />

            <Text style={s.dividerText}>
              OR
            </Text>

            <View style={s.dividerLine} />

          </View>

          <Text style={s.guestHeading}>
            Explore without an account
          </Text>

          <Text style={s.guestDescription}>
            Try personalized food comparisons for your family.
          </Text>

          <Pressable

            accessibilityRole="button"

            accessibilityLabel="Try as Guest"

            accessibilityHint={
              'Start a temporary session without ' +
              'creating an account'
            }

            accessibilityState={{
              disabled: busy,
              busy: guestLoading,
            }}

            disabled={busy}

            onPress={handleGuest}

            onFocus={() =>
              setFocused('guest')
            }

            onBlur={() => setFocused('')}

            style={({ pressed }) => [
              s.guestButton,
              pressed && s.guestPressed,
              focused === 'guest' &&
                s.focusRing,
              busy && s.disabledButton,
            ]}

          >

            {guestLoading ? (

              <View style={s.loadingRow}>

                <ActivityIndicator
                  color={C.green}
                />

                <Text style={s.guestButtonText}>
                  Starting session...
                </Text>

              </View>

            ) : (

              <Text style={s.guestButtonText}>
                Try as Guest
              </Text>

            )}

          </Pressable>

          <Text style={s.guestNote}>
            No account required.
          </Text>

          <View style={s.privacyBox}>

            <Text style={s.privacyTitle}>
              Your privacy matters
            </Text>

            <Text style={s.privacyText}>
              Guest profiles are temporary.
              You can use sample health information
              instead of sharing personal details.
            </Text>

          </View>

        </View>

      </View>


      {/* ==============================================
          FOOTER
      =============================================== */}

      <Text style={s.footer}>
        FoodFit AI · Personalized food-label education
      </Text>

      <Text style={s.footerNote}>
        Educational guidance, not medical advice.
        Always check the actual product label.
      </Text>

    </ScrollView>

  );
}


// =====================================================
// 7. RESPONSIVE AND ACCESSIBLE STYLES
// =====================================================

const s = StyleSheet.create({

  page: {
    flex: 1,
    backgroundColor: C.greenSoft,
  },

  pageContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },

  container: {
    width: '100%',
    alignSelf: 'center',
    backgroundColor: C.card,
    borderRadius: LAYOUT.cardRadius,
    borderWidth: 1,
    borderColor: C.line,
    overflow: 'hidden',
  },

  desktopContainer: {
    maxWidth: LAYOUT.authMaxWidth,
    flexDirection: 'row',
    minHeight: 560,
  },

  mobileContainer: {
    maxWidth: LAYOUT.mobileAuthWidth,
    flexDirection: 'column',
  },


  // BRAND PANEL

  pattern: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.09,
    overflow: 'hidden',
  },

  brandPanel: {
    overflow: 'hidden',
    backgroundColor: C.green,
    justifyContent: 'center',
  },

  desktopBrandPanel: {
    flex: 1,
    padding: 36,
    borderTopLeftRadius: 23,
    borderBottomLeftRadius: 23,
  },

  mobileBrandPanel: {
    padding: 28,
    borderTopLeftRadius: 23,
    borderTopRightRadius: 23,
  },

  brand: {
    color: C.white,
    fontSize: 52,
    fontWeight: '900',
    marginBottom: SPACE.lg,
  },

  brandHeading: {
    color: C.white,
    fontWeight: '800',
    marginBottom: SPACE.lg,
  },

  brandDescription: {
    color: C.white,
    fontSize: FONT.body,
    lineHeight: 26,
  },

  featureList: {
    marginTop: SPACE.xxl,
  },

  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACE.md,
  },

  checkCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: C.white,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACE.md,
  },

  checkText: {
    color: C.white,
    fontSize: 16,
    fontWeight: '800',
  },

  featureText: {
    color: C.white,
    fontSize: FONT.body,
    lineHeight: 24,
    flex: 1,
  },

  brandTagline: {
    color: C.white,
    fontSize: FONT.subtitle,
    fontWeight: '700',
    lineHeight: 26,
    marginTop: SPACE.xxl,
  },


  // LOGIN FORM

  formPanel: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    backgroundColor: C.card,
  },

  heading: {
    color: C.ink,
    fontSize: 28,
    fontWeight: '800',
  },

  description: {
    color: C.muted,
    fontSize: FONT.body,
    lineHeight: 24,
    marginTop: SPACE.md,
    marginBottom: SPACE.lg,
  },

  label: {
    color: C.ink,
    fontSize: FONT.body,
    fontWeight: '700',
    marginTop: SPACE.lg,
    marginBottom: SPACE.sm,
  },

  input: {
    minHeight: 54,
    borderWidth: 2,
    borderColor: C.line,
    borderRadius: LAYOUT.inputRadius,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: C.card,
    color: C.ink,
    fontSize: FONT.input,
  },

  focusedInput: {
    borderColor: C.focus,
  },

  errorInput: {
    borderColor: C.red,
  },


  // PASSWORD

  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: C.line,
    borderRadius: LAYOUT.inputRadius,
    backgroundColor: C.card,
  },

  passwordInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 54,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: FONT.input,
    color: C.ink,
  },

  passwordToggle: {
    minHeight: LAYOUT.minTouchTarget,
    minWidth: 64,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 10,
    borderWidth: 2,
    borderColor: 'transparent',
    borderRadius: 8,
  },

  toggleText: {
    color: C.blue,
    fontSize: FONT.small,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },


  // ERROR MESSAGES

  fieldError: {
    color: C.red,
    fontSize: FONT.small,
    lineHeight: 22,
    marginTop: SPACE.sm,
    fontWeight: '600',
  },

  errorBox: {
    backgroundColor: C.redSoft,
    borderWidth: 1,
    borderColor: C.red,
    borderRadius: 12,
    padding: SPACE.lg,
    marginTop: SPACE.lg,
  },

  errorMessage: {
    color: C.red,
    fontSize: FONT.small,
    lineHeight: 22,
    fontWeight: '600',
  },


  // LOGIN BUTTON

  loginButton: {
    minHeight: 56,
    backgroundColor: C.green,
    borderRadius: LAYOUT.buttonRadius,
    borderWidth: 3,
    borderColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACE.md,
    marginTop: SPACE.xl,
  },

  buttonText: {
    color: C.white,
    fontSize: FONT.button,
    fontWeight: '800',
  },

  focusRing: {
    borderColor: C.focus,
  },

  primaryFocus: {
    borderColor: C.ink,
  },

  pressedButton: {
    backgroundColor: '#0C5032',
  },

  disabledButton: {
    opacity: 0.65,
  },

  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.sm,
  },


  // REGISTRATION

  registerButton: {
    minHeight: LAYOUT.minTouchTarget,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
    borderRadius: LAYOUT.buttonRadius,
    marginTop: SPACE.sm,
  },

  registerText: {
    color: C.green,
    fontSize: FONT.body,
    fontWeight: '700',
    textDecorationLine: 'underline',
    textAlign: 'center',
  },


  // DIVIDER

  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: SPACE.lg,
  },

  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: C.line,
  },

  dividerText: {
    color: C.muted,
    fontSize: FONT.small,
    fontWeight: '700',
    paddingHorizontal: SPACE.md,
  },


  // GUEST ACCESS

  guestHeading: {
    color: C.ink,
    fontSize: FONT.subtitle,
    fontWeight: '800',
    textAlign: 'center',
  },

  guestDescription: {
    color: C.muted,
    fontSize: FONT.small,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: SPACE.sm,
  },

  guestButton: {
    minHeight: 56,
    backgroundColor: C.card,
    borderWidth: 3,
    borderColor: C.green,
    borderRadius: LAYOUT.buttonRadius,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACE.md,
    marginTop: SPACE.lg,
  },

  guestPressed: {
    backgroundColor: C.greenSoft,
  },

  guestButtonText: {
    color: C.green,
    fontSize: FONT.button,
    fontWeight: '800',
    textAlign: 'center',
  },

  guestNote: {
    color: C.muted,
    fontSize: FONT.small,
    textAlign: 'center',
    lineHeight: 22,
    marginTop: SPACE.sm,
  },


  // PRIVACY INFORMATION

  privacyBox: {
    backgroundColor: C.blueSoft,
    borderWidth: 1,
    borderColor: C.blue,
    borderRadius: 12,
    padding: SPACE.lg,
    marginTop: SPACE.xl,
  },

  privacyTitle: {
    color: C.blue,
    fontSize: FONT.body,
    fontWeight: '800',
  },

  privacyText: {
    color: C.ink,
    fontSize: FONT.small,
    lineHeight: 22,
    marginTop: SPACE.xs,
  },


  // FOOTER

  footer: {
    color: C.muted,
    fontSize: FONT.small,
    textAlign: 'center',
    marginTop: SPACE.xl,
  },

  footerNote: {
    color: C.muted,
    fontSize: FONT.small,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: SPACE.xs,
    marginBottom: SPACE.md,
  },

});
