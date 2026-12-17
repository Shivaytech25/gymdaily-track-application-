import { router } from "expo-router";
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Phone,
  User,
} from "lucide-react-native";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { NexFitLogo } from "../components/NexFitLogo";
import { COLORS } from "../constants/theme";
import { useAuth } from "../context/AuthContext";
import { getApiBaseUrl } from "../services/apiConfig";

const LIME = COLORS.primary;
const BACKGROUND = COLORS.background;
const SURFACE = COLORS.surface;
const MUTED = COLORS.textSecondary;
const WHITE = COLORS.secondary;

export default function RegisterScreen() {
  const { signIn, isAuthenticated, isInitializing } = useAuth();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!isInitializing && isAuthenticated) {
      router.replace("/(tabs)");
    }
  }, [isInitializing, isAuthenticated]);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleRegister() {
    setError("");

    const normalizedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedPhone = phone.trim().replace(/[\s\-()]/g, "");

    if (!normalizedName || !normalizedEmail || !password || !confirmPassword) {
      setError("Please fill in all required fields.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    if (normalizedPhone) {
      const indianRegex = /^(?:\+91|91|0)?[6-9]\d{9}$/;
      const internationalRegex = /^\+?[1-9]\d{6,14}$/;
      if (!indianRegex.test(normalizedPhone) && !internationalRegex.test(normalizedPhone)) {
        setError("Please enter a valid phone number (10-digit Indian number or international format with +).");
        return;
      }
    }

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);

      const response = await fetch(`${getApiBaseUrl()}/auth/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: normalizedName,
          email: normalizedEmail,
          ...(normalizedPhone ? { phoneNumber: normalizedPhone } : {}),
          password,
        }),
      });

      const result = await response.json().catch(() => null);

      if (!result || typeof result !== "object") {
        setError("Server returned an invalid response. Please try again.");
        return;
      }

      if (!response.ok || result.success === false) {
        setError(result.message || "Unable to create your account.");
        return;
      }

      const data = result.data ?? result;
      const accessToken = data.accessToken ?? data.token;
      const user = data.user;

      if (accessToken && user) {
        await signIn(accessToken, user);
        router.replace("/(tabs)");
        return;
      }

      // Some registration APIs create the account without logging the
      // user in. In that case, return to login.
      router.replace("/login");
    } catch (err) {
      setError(
        err instanceof Error && err.message.includes("EXPO_PUBLIC_API_URL")
          ? err.message
          : "Cannot connect to NexFit. Please check your connection and try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 16,
            paddingBottom: insets.bottom + 32,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Pressable
          style={styles.backButton}
          onPress={() => router.replace("/login")}
          disabled={loading}
        >
          <ArrowLeft size={20} color={WHITE} />
          <Text style={styles.backText}>Back to login</Text>
        </Pressable>

        <NexFitLogo
          variant="emblem"
          size={48}
          withContainer
          style={styles.logo}
        />

        <Text style={styles.brand}>
          NEX<Text style={styles.brandAccent}>FIT</Text>
        </Text>

        <Text style={styles.tagline}>START YOUR FITNESS JOURNEY</Text>

        <View style={styles.headingContainer}>
          <Text style={styles.heading}>Create account.</Text>
          <Text style={styles.subtitle}>
            Build better habits. Get stronger. Track your progress.
          </Text>
        </View>

        <View style={styles.form}>
          <Text style={styles.label}>FULL NAME</Text>

          <View style={styles.inputContainer}>
            <User size={19} color={MUTED} />
            <TextInput
              style={styles.input}
              placeholder="Enter your full name"
              placeholderTextColor={COLORS.textMuted}
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
              autoComplete="name"
              textContentType="name"
              editable={!loading}
              returnKeyType="next"
            />
          </View>

          <Text style={styles.label}>EMAIL ADDRESS</Text>

          <View style={styles.inputContainer}>
            <Mail size={19} color={MUTED} />
            <TextInput
              style={styles.input}
              placeholder="you@example.com"
              placeholderTextColor={COLORS.textMuted}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              editable={!loading}
              returnKeyType="next"
            />
          </View>

          <Text style={styles.label}>PHONE NUMBER (OPTIONAL)</Text>

          <View style={styles.inputContainer}>
            <Phone size={19} color={MUTED} />
            <TextInput
              style={styles.input}
              placeholder="+91 9876543210"
              placeholderTextColor={COLORS.textMuted}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              autoComplete="tel"
              textContentType="telephoneNumber"
              editable={!loading}
              returnKeyType="next"
            />
          </View>

          <Text style={styles.label}>PASSWORD</Text>

          <View style={styles.inputContainer}>
            <Lock size={19} color={MUTED} />
            <TextInput
              style={styles.input}
              placeholder="Minimum 8 characters"
              placeholderTextColor={COLORS.textMuted}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
              editable={!loading}
              returnKeyType="next"
            />
            <Pressable
              onPress={() => setShowPassword((current) => !current)}
              hitSlop={10}
              accessibilityLabel={
                showPassword ? "Hide password" : "Show password"
              }
            >
              {showPassword ? (
                <EyeOff size={20} color={MUTED} />
              ) : (
                <Eye size={20} color={MUTED} />
              )}
            </Pressable>
          </View>

          <Text style={styles.label}>CONFIRM PASSWORD</Text>

          <View style={styles.inputContainer}>
            <Lock size={19} color={MUTED} />
            <TextInput
              style={styles.input}
              placeholder="Re-enter your password"
              placeholderTextColor={COLORS.textMuted}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
              editable={!loading}
              onSubmitEditing={handleRegister}
              returnKeyType="go"
            />
          </View>

          {error ? (
            <View style={styles.errorContainer}>
              <AlertCircle size={17} color={COLORS.danger} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <Pressable
            style={({ pressed }) => [
              styles.registerButton,
              pressed && !loading ? styles.buttonPressed : null,
              loading ? styles.buttonDisabled : null,
            ]}
            onPress={handleRegister}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={BACKGROUND} />
            ) : (
              <Text style={styles.registerButtonText}>CREATE ACCOUNT →</Text>
            )}
          </Pressable>

          <View style={styles.loginContainer}>
            <Text style={styles.loginText}>Already have an account? </Text>
            <Pressable
              onPress={() => router.replace("/login")}
              disabled={loading}
            >
              <Text style={styles.loginLink}>Sign In</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.footer}>
          <View style={styles.footerLine} />
          <Text style={styles.footerText}>
            BUILT FOR PROGRESS. DESIGNED FOR YOU.
          </Text>
          <Text style={styles.version}>NEXFIT • FITNESS TRACKING</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BACKGROUND,
  },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 28,
    paddingTop: 35,
    paddingBottom: 32,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    alignSelf: "flex-start",
    marginBottom: 28,
  },
  backText: {
    color: WHITE,
    fontSize: 13,
    fontWeight: "600",
  },
  logo: {
    alignSelf: "center",
    marginBottom: 17,
  },
  brand: {
    color: WHITE,
    fontSize: 31,
    fontWeight: "900",
    letterSpacing: 3,
    textAlign: "center",
  },
  brandAccent: {
    color: LIME,
  },
  tagline: {
    color: MUTED,
    fontSize: 10,
    letterSpacing: 2.5,
    textAlign: "center",
    marginTop: 8,
  },
  headingContainer: {
    marginTop: 35,
    marginBottom: 25,
  },
  heading: {
    color: WHITE,
    fontSize: 32,
    fontWeight: "800",
    letterSpacing: -1,
  },
  subtitle: {
    color: MUTED,
    fontSize: 14,
    lineHeight: 22,
    marginTop: 9,
  },
  form: {
    gap: 12,
  },
  label: {
    color: COLORS.secondary,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.5,
    marginTop: 5,
  },
  inputContainer: {
    minHeight: 55,
    borderRadius: 14,
    backgroundColor: SURFACE,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  input: {
    flex: 1,
    color: WHITE,
    fontSize: 14,
    paddingVertical: 14,
  },
  errorContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
    marginTop: 5,
  },
  errorText: {
    flex: 1,
    color: COLORS.danger,
    fontSize: 13,
    lineHeight: 19,
  },
  registerButton: {
    minHeight: 57,
    borderRadius: 15,
    backgroundColor: LIME,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
  },
  buttonPressed: {
    opacity: 0.8,
  },
  buttonDisabled: {
    opacity: 0.65,
  },
  registerButtonText: {
    color: BACKGROUND,
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 1.2,
  },
  loginContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    flexWrap: "wrap",
    marginTop: 12,
  },
  loginText: {
    color: MUTED,
    fontSize: 13,
  },
  loginLink: {
    color: LIME,
    fontSize: 13,
    fontWeight: "800",
  },
  footer: {
    alignItems: "center",
    marginTop: 35,
  },
  footerLine: {
    width: 42,
    height: 3,
    borderRadius: 3,
    backgroundColor: LIME,
    marginBottom: 18,
  },
  footerText: {
    color: COLORS.textSecondary,
    fontSize: 9,
    letterSpacing: 1.2,
    textAlign: "center",
  },
  version: {
    color: COLORS.textMuted,
    fontSize: 10,
    letterSpacing: 1,
    marginTop: 12,
  },
});
