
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
  FONT,
  SPACE,
  LAYOUT,
} from '@/constants/theme';

export default function Register() {
  const { width } = useWindowDimensions();

  const isMobile = width < 600;

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] =
    useState('');

  const [showPassword, setShowPassword] =
    useState(false);

  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false);

  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  const [focused, setFocused] = useState('');

  const { register } = useAuth();

  // ===================================================
  // ACCOUNT REGISTRATION
  // ===================================================

  async function go() {
    if (loading) return;

    setErr('');

    if (
      !firstName.trim() ||
      !lastName.trim() ||
      !email.trim() ||
      !password ||
      !confirmPassword
    ) {
      setErr('Please fill in all fields.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErr('Please enter a valid email address.');
      return;
    }

    if (password.length < 8) {
      setErr('Password must be at least 8 characters.');
      return;
    }

    if (password !== confirmPassword) {
      setErr('Passwords do not match.');
      return;
    }

    try {
      setLoading(true);

      await register(
        firstName.trim(),
        lastName.trim(),
        email.trim().toLowerCase(),
        password
      );

      router.replace('/home');

    } catch (error: unknown) {

      setErr(
        error instanceof Error
          ? error.message
          : 'Unable to create account.'
      );

    } finally {

      setLoading(false);

    }
  }

  // ===================================================
  // USER INTERFACE
  // ===================================================

  return (
    <ScrollView
      style={s.page}
      contentContainerStyle={[
        s.pageContent,
        {
          padding: isMobile
            ? LAYOUT.mobilePadding
            : LAYOUT.desktopPadding,
        },
      ]}
      keyboardShouldPersistTaps="handled"
    >
      <View
        style={[
          s.card,
          { padding: isMobile ? 24 : 32 },
        ]}
      >

        {/* PAGE HEADING */}

        <View style={s.iconContainer}>
          <Ionicons
            name="person-add-outline"
            size={32}
            color={C.green}
          />
        </View>

        <Text
          style={s.h1}
          accessibilityRole="header"
        >
          Create your account
        </Text>

        <Text style={s.p}>
          Save your health profile, personalized
          food assessments and scan history.
        </Text>

        {/* FIRST NAME */}

        <Text style={s.label}>First name</Text>

        <TextInput
          style={[
            s.input,
            focused === 'firstName' && s.focused,
          ]}
          placeholder="Enter first name"
          placeholderTextColor={C.muted}
          accessibilityLabel="First name"
          autoCapitalize="words"
          autoComplete="given-name"
          maxLength={100}
          editable={!loading}
          value={firstName}
          onChangeText={setFirstName}
          onFocus={() => setFocused('firstName')}
          onBlur={() => setFocused('')}
        />

        {/* LAST NAME */}

        <Text style={s.label}>Last name</Text>

        <TextInput
          style={[
            s.input,
            focused === 'lastName' && s.focused,
          ]}
          placeholder="Enter last name"
          placeholderTextColor={C.muted}
          accessibilityLabel="Last name"
          autoCapitalize="words"
          autoComplete="family-name"
          maxLength={100}
          editable={!loading}
          value={lastName}
          onChangeText={setLastName}
          onFocus={() => setFocused('lastName')}
          onBlur={() => setFocused('')}
        />

        {/* EMAIL */}

        <Text style={s.label}>Email address</Text>

        <TextInput
          style={[
            s.input,
            focused === 'email' && s.focused,
          ]}
          placeholder="Enter email address"
          placeholderTextColor={C.muted}
          accessibilityLabel="Email address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          keyboardType="email-address"
          editable={!loading}
          value={email}
          onChangeText={setEmail}
          onFocus={() => setFocused('email')}
          onBlur={() => setFocused('')}
        />

        {/* PASSWORD */}

        <Text style={s.label}>Password</Text>

        <View
          style={[
            s.passwordContainer,
            focused === 'password' && s.focused,
          ]}
        >
          <TextInput
            style={s.passwordInput}
            placeholder="Create a password"
            placeholderTextColor={C.muted}
            accessibilityLabel="Password"
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry={!showPassword}
            autoComplete="new-password"
            editable={!loading}
            value={password}
            onChangeText={setPassword}
            onFocus={() => setFocused('password')}
            onBlur={() => setFocused('')}
          />

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              showPassword
                ? 'Hide password'
                : 'Show password'
            }
            onPress={() =>
              setShowPassword(previous => !previous)
            }
            style={s.passwordToggle}
          >
            <Text style={s.toggleText}>
              {showPassword ? 'Hide' : 'Show'}
            </Text>
          </Pressable>
        </View>

        <Text style={s.hint}>
          Use at least 8 characters.
        </Text>

        {/* CONFIRM PASSWORD */}

        <Text style={s.label}>
          Confirm password
        </Text>

        <View
          style={[
            s.passwordContainer,
            focused === 'confirmPassword' &&
              s.focused,
          ]}
        >
          <TextInput
            style={s.passwordInput}
            placeholder="Re-enter password"
            placeholderTextColor={C.muted}
            accessibilityLabel="Confirm password"
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry={!showConfirmPassword}
            autoComplete="new-password"
            editable={!loading}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            onFocus={() =>
              setFocused('confirmPassword')
            }
            onBlur={() => setFocused('')}
            onSubmitEditing={go}
            returnKeyType="go"
          />

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              showConfirmPassword
                ? 'Hide confirmation password'
                : 'Show confirmation password'
            }
            onPress={() =>
              setShowConfirmPassword(
                previous => !previous
              )
            }
            style={s.passwordToggle}
          >
            <Text style={s.toggleText}>
              {showConfirmPassword
                ? 'Hide'
                : 'Show'}
            </Text>
          </Pressable>
        </View>

        {/* ERROR MESSAGE */}

        {!!err && (
          <View style={s.errorBox}>
            <Text
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={s.err}
            >
              {err}
            </Text>
          </View>
        )}

        {/* CREATE ACCOUNT */}

        <Pressable
          accessibilityRole="button"
          accessibilityState={{
            disabled: loading,
            busy: loading,
          }}
          style={[
            s.btn,
            loading && s.disabledBtn,
            focused === 'register' && s.focused,
          ]}
          onPress={go}
          disabled={loading}
          onFocus={() => setFocused('register')}
          onBlur={() => setFocused('')}
        >
          {loading ? (
            <View style={s.loadingRow}>
              <ActivityIndicator color={C.white} />
              <Text style={s.bt}>
                Creating account...
              </Text>
            </View>
          ) : (
            <Text style={s.bt}>
              Create Account
            </Text>
          )}
        </Pressable>

        {/* EXISTING ACCOUNT */}

        <Pressable
          accessibilityRole="link"
          disabled={loading}
          onPress={() => router.replace('/login')}
          onFocus={() => setFocused('login')}
          onBlur={() => setFocused('')}
          style={[
            s.linkButton,
            focused === 'login' && s.focused,
          ]}
        >
          <Text style={s.link}>
            Already have an account? Log in
          </Text>
        </Pressable>

        {/* PRIVACY NOTICE */}

        <View style={s.privacyBox}>
          <Ionicons
            name="shield-checkmark-outline"
            size={22}
            color={C.blue}
          />

          <View style={s.flex}>
            <Text style={s.privacyTitle}>
              Your privacy matters
            </Text>

            <Text style={s.privacyText}>
              Choose which health information you
              want to provide when setting up
              your profile.
            </Text>
          </View>
        </View>

      </View>

      {/* FOOTER */}

      <Text style={s.footer}>
        FoodFit AI · Your food. Your family. Your choices.
      </Text>

      <Text style={s.footerNote}>
        Educational guidance, not medical advice.
        Always check the actual product label.
      </Text>

    </ScrollView>
  );
}

// =====================================================
// RESPONSIVE AND ACCESSIBLE STYLES
// =====================================================

const s = StyleSheet.create({

  page: {
    flex: 1,
    backgroundColor: 'transparent',
  },

  pageContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },

  card: {
    maxWidth: 520,
    width: '100%',
    alignSelf: 'center',
    backgroundColor: C.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: C.line,
  },

  iconContainer: {
    width: 60,
    height: 60,
    backgroundColor: C.greenSoft,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACE.lg,
  },

  h1: {
    fontSize: 30,
    fontWeight: '800',
    color: C.ink,
  },

  p: {
    color: C.muted,
    fontSize: FONT.body,
    lineHeight: 24,
    marginVertical: SPACE.md,
  },

  label: {
    color: C.ink,
    fontSize: FONT.body,
    fontWeight: '700',
    marginTop: SPACE.lg,
    marginBottom: SPACE.sm,
  },

  input: {
    minHeight: 52,
    borderWidth: 2,
    borderColor: C.line,
    borderRadius: 12,
    paddingHorizontal: 15,
    paddingVertical: 12,
    backgroundColor: C.card,
    color: C.ink,
    fontSize: FONT.input,
  },

  focused: {
    borderColor: C.focus,
  },

  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: C.line,
    borderRadius: 12,
    backgroundColor: C.card,
  },

  passwordInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 52,
    paddingHorizontal: 15,
    paddingVertical: 12,
    color: C.ink,
    fontSize: FONT.input,
  },

  passwordToggle: {
    minHeight: 48,
    minWidth: 64,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },

  toggleText: {
    color: C.blue,
    fontSize: FONT.small,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },

  hint: {
    color: C.muted,
    fontSize: FONT.small,
    lineHeight: 22,
    marginTop: SPACE.sm,
  },

  btn: {
    minHeight: 54,
    backgroundColor: C.green,
    padding: 16,
    borderRadius: 12,
    borderWidth: 3,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACE.xl,
  },

  disabledBtn: {
    opacity: 0.6,
  },

  bt: {
    color: C.white,
    fontWeight: '800',
    fontSize: FONT.button,
    textAlign: 'center',
  },

  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
  },

  linkButton: {
    minHeight: 48,
    borderWidth: 2,
    borderColor: 'transparent',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACE.sm,
  },

  link: {
    textAlign: 'center',
    color: C.green,
    fontWeight: '700',
    fontSize: FONT.small,
    textDecorationLine: 'underline',
  },

  errorBox: {
    backgroundColor: C.redSoft,
    borderWidth: 1,
    borderColor: C.red,
    borderRadius: 12,
    padding: SPACE.md,
    marginTop: SPACE.lg,
  },

  err: {
    color: C.red,
    fontSize: FONT.small,
    fontWeight: '600',
    lineHeight: 22,
  },

  privacyBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACE.sm,
    backgroundColor: C.blueSoft,
    borderWidth: 1,
    borderColor: C.blue,
    borderRadius: 12,
    padding: SPACE.lg,
    marginTop: SPACE.lg,
  },

  flex: {
    flex: 1,
    minWidth: 0,
  },

  privacyTitle: {
    color: C.blue,
    fontSize: FONT.small,
    fontWeight: '800',
  },

  privacyText: {
    color: C.ink,
    fontSize: FONT.small,
    lineHeight: 22,
    marginTop: SPACE.xs,
  },

  footer: {
    color: C.muted,
    fontSize: FONT.small,
    textAlign: 'center',
    marginTop: SPACE.xl,
    lineHeight: 22,
  },

  footerNote: {
    color: C.muted,
    fontSize: FONT.small,
    textAlign: 'center',
    marginTop: SPACE.sm,
    lineHeight: 22,
  },

});
