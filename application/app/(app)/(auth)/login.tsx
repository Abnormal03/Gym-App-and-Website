import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useGlobalSearchParams, useRouter } from "expo-router";
import { colors, type ThemeMode } from "../../../src/constants/colors";
import { useTheme } from "../../../src/hooks/useTheme";
import { useAuth } from "../../../src/hooks/useAuthStore";
import { Button } from "../../../src/components/common/Button";
import { ThemeModeToggle } from "../../../src/components/common/ThemeModeToggle";
import {
  getMemberAuthScale,
  MEMBER_AUTH_FONT_SCALE,
  MemberAuthDesktopLayout,
} from "../../../src/components/auth/MemberAuthDesktopLayout";

type Props = { mode?: ThemeMode; onToggleMode?: (mode: ThemeMode) => void };

export default function LoginScreen({
  mode: providedMode,
  onToggleMode,
}: Props) {
  const { mode: appMode, setMode: setAppMode } = useTheme();
  const { width } = useWindowDimensions();
  const isDesktop = Platform.OS === "web" && width >= 1100;
  const authScale = getMemberAuthScale(width);
  const fontScale = MEMBER_AUTH_FONT_SCALE;
  const mode = providedMode ?? appMode;
  const palette = colors[mode];
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const router = useRouter();
  const params = useGlobalSearchParams<{ returnTo?: string | string[] }>();
  const { handleLogin, loading, error } = useAuth();
  const hasError = Boolean(error);

  const toggleMode = (nextMode: ThemeMode) => {
    void setAppMode(nextMode);
    onToggleMode?.(nextMode);
  };

  if (isDesktop) {
    return (
      <MemberAuthDesktopLayout
        mode={mode}
        scale={authScale}
        fontScale={fontScale}
        onToggleMode={toggleMode}
        heroTitle="Book the floor, the coach and the meal plan in one checkout."
        heroDescription="Reserve gym time in Addis Ababa, add a trainer or physiotherapist, and chat with a nutrition consultant, all paid in ETB."
        heroTitleMaxWidth={460}
        footer={
          <Text style={[styles.switchText, { color: palette.muted, fontSize: 14 * fontScale, marginTop: 21 * authScale }]}>
            New here?{" "}
            <Text
              onPress={() => router.replace({
                pathname: "/(auth)/signup",
                params: params.returnTo ? { returnTo: Array.isArray(params.returnTo) ? params.returnTo[0] : params.returnTo } : {},
              })}
              style={{ color: palette.primary, fontWeight: "700" }}
            >
              Create an account
            </Text>
          </Text>
        }
      >
        <Text style={[styles.desktopTitle, { color: palette.foreground, fontSize: 24 * fontScale, lineHeight: 30 * fontScale, letterSpacing: -0.5 * fontScale }]}>Welcome back</Text>
        <Text style={[styles.desktopDescription, { color: palette.muted, fontSize: 12 * fontScale, lineHeight: 18 * fontScale, marginTop: 2 * authScale, marginBottom: 16 * authScale }]}>
          Sign in to book sessions and track your training.
        </Text>

        {hasError && (
          <View
            style={[
              styles.errorBanner,
              { backgroundColor: mode === "dark" ? "#431C1A" : "#FDEBE9", gap: 10 * authScale, borderRadius: 14 * authScale, padding: 14 * authScale, marginBottom: 16 * authScale },
            ]}
            accessibilityRole="alert"
          >
            <Ionicons name="alert-circle-outline" size={16 * authScale} color={palette.error} />
            <View style={styles.errorCopy}>
              <Text style={[styles.errorTitle, { color: palette.error, fontSize: 14 * fontScale, lineHeight: 19 * fontScale }]}>We couldn’t sign you in</Text>
              <Text style={[styles.errorMessage, { color: palette.error, fontSize: 13 * fontScale, lineHeight: 19 * fontScale }]}>
                {error}
              </Text>
            </View>
          </View>
        )}

        <AuthField
          label="Email or phone"
          placeholder="example@bolefitness.com"
          icon="person-outline"
          value={email}
          onChangeText={setEmail}
          palette={palette}
          invalid={hasError}
          keyboardType="email-address"
          autoCapitalize="none"
          desktop
          scale={authScale}
          fontScale={fontScale}
        />
        <AuthField
          label="Password"
          placeholder="Password"
          icon="lock-closed-outline"
          value={password}
          onChangeText={setPassword}
          palette={palette}
          invalid={hasError}
          secureTextEntry={!showPassword}
          desktop
          scale={authScale}
          fontScale={fontScale}
          right={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={showPassword ? "Hide password" : "Show password"}
              onPress={() => setShowPassword((value) => !value)}
              hitSlop={8}
            >
              <Ionicons
                name={showPassword ? "eye-off-outline" : "eye-outline"}
                size={18 * authScale}
                color={palette.muted}
              />
            </Pressable>
          }
        />

        {hasError && (
          <View style={[styles.fieldError, { gap: 6 * authScale, marginTop: -7 * authScale, marginBottom: 14 * authScale }]} accessibilityRole="alert">
            <Ionicons name="alert-circle-outline" size={14 * authScale} color={palette.error} />
            <Text style={[styles.fieldErrorText, { color: palette.error, fontSize: 13 * fontScale, lineHeight: 18 * fontScale }]}>
              Incorrect email, phone or password
            </Text>
          </View>
        )}
        <Pressable accessibilityRole="button" style={[styles.desktopForgotPassword, { marginTop: -7 * authScale, marginBottom: 12 * authScale }]}>
          <Text style={[styles.link, { color: palette.primary, fontSize: 13 * fontScale }]}>Forgot password?</Text>
        </Pressable>
        <Button
          mode={mode}
          title="Sign in"
          loading={loading}
          onPress={() => handleLogin({ email, password })}
          style={[styles.desktopSubmit, { minHeight: 40 * authScale, height: 40 * authScale, borderRadius: 10 * authScale, marginTop: 2 * authScale }]}
          textStyle={[styles.desktopSubmitText, { fontSize: 13 * fontScale }]}
        />
      </MemberAuthDesktopLayout>
    );
  }

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: palette.background }]}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <ThemeModeToggle
            mode={mode}
            compact={Platform.OS === "web"}
            onChangeMode={toggleMode}
          />

          <View style={styles.brand}>
            <View style={[styles.mark, { backgroundColor: palette.primary }]}>
              <MaterialCommunityIcons
                name="dumbbell"
                size={34}
                color="#FFFFFF"
              />
            </View>
            <Text style={[styles.brandName, { color: palette.foreground }]}>
              Bole Elite
            </Text>
            <Text style={[styles.brandLocation, { color: palette.muted }]}>
              ADDIS ABABA · ETHIOPIA
            </Text>
          </View>

          <View style={styles.form}>
            <Text style={[styles.title, { color: palette.foreground }]}>
              Welcome back
            </Text>
            <Text style={[styles.description, { color: palette.muted }]}>
              Sign in to book sessions and track your training.
            </Text>

            {hasError && (
              <View
                style={[
                  styles.errorBanner,
                  { backgroundColor: mode === "dark" ? "#431C1A" : "#FDEBE9" },
                ]}
                accessibilityRole="alert"
              >
                <Ionicons
                  name="alert-circle-outline"
                  size={16}
                  color={palette.error}
                />
                <View style={styles.errorCopy}>
                  <Text style={[styles.errorTitle, { color: palette.error }]}>
                    We couldn’t sign you in
                  </Text>
                  <Text style={[styles.errorMessage, { color: palette.error }]}>
                    {error}
                  </Text>
                </View>
              </View>
            )}

            <AuthField
              label="Email or phone"
              placeholder="example@bolefitness.com"
              icon="person-outline"
              value={email}
              onChangeText={setEmail}
              palette={palette}
              invalid={hasError}
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <View style={styles.passwordLabelRow}>
              <Text style={[styles.label, { color: palette.foreground }]}>
                Password
              </Text>
            </View>
            <AuthField
              label=""
              placeholder="Password"
              icon="lock-closed-outline"
              value={password}
              onChangeText={setPassword}
              palette={palette}
              invalid={hasError}
              secureTextEntry={!showPassword}
              right={
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    showPassword ? "Hide password" : "Show password"
                  }
                  onPress={() => setShowPassword((value) => !value)}
                  hitSlop={8}
                >
                  <Ionicons
                    name={showPassword ? "eye-off-outline" : "eye-outline"}
                    size={18}
                    color={palette.muted}
                  />
                </Pressable>
              }
            />

            {hasError && (
              <View style={styles.fieldError} accessibilityRole="alert">
                <Ionicons
                  name="alert-circle-outline"
                  size={14}
                  color={palette.error}
                />
                <Text style={[styles.fieldErrorText, { color: palette.error }]}>
                  Incorrect email, phone or password
                </Text>
              </View>
            )}
            <Pressable accessibilityRole="button" style={styles.forgotPassword}>
              <Text style={[styles.link, { color: palette.primary }]}>
                Forgot password?
              </Text>
            </Pressable>

            <Button
              mode={mode}
              title="Sign in"
              loading={loading}
              onPress={() => handleLogin({ email, password })}
              style={styles.submit}
              textStyle={styles.submitText}
            />
          </View>

          <Text style={[styles.switchText, { color: palette.muted }]}>
            New to Bole Elite?{" "}
            <Text
              onPress={() => router.replace({
                pathname: "/(auth)/signup",
                params: params.returnTo ? { returnTo: Array.isArray(params.returnTo) ? params.returnTo[0] : params.returnTo } : {},
              })}
              style={{ color: palette.primary }}
            >
              Create an account
            </Text>
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function AuthField({
  label,
  placeholder,
  icon,
  value,
  onChangeText,
  palette,
  invalid,
  secureTextEntry,
  right,
  keyboardType,
  autoCapitalize,
  desktop = false,
  scale = 1,
  fontScale = 1,
}: any) {
  return (
    <View style={[styles.fieldWrap, desktop && styles.desktopFieldWrap, desktop && { marginBottom: 12 * scale }]}>
      {label ? (
        <Text style={[styles.label, desktop && styles.desktopLabel, { color: palette.foreground }, desktop && { fontSize: 11 * fontScale, lineHeight: 15 * fontScale, marginBottom: 4 * scale }]}>
          {label}
        </Text>
      ) : null}
      <View
        style={[
          styles.field,
          desktop && styles.desktopField,
          desktop && { height: 42 * scale, borderRadius: 10 * scale, gap: 12 * scale, paddingHorizontal: 12 * scale },
          {
            backgroundColor: desktop ? palette.background : palette.card,
            borderColor: invalid ? palette.error : desktop ? palette.border : "transparent",
          },
        ]}
      >
        {!desktop && <Ionicons name={icon} size={17} color={palette.muted} />}
        <TextInput
          accessibilityLabel={label || placeholder}
          placeholder={placeholder}
          placeholderTextColor={palette.muted}
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          style={[styles.input, { color: palette.foreground }, desktop && { fontSize: 15 * fontScale }]}
        />
        {right}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  content: {
    flexGrow: 1,
    width: "100%",
    maxWidth: 460,
    alignSelf: "center",
    paddingHorizontal: 24,
    paddingTop: 14,
    paddingBottom: 24,
  },
  brand: { alignItems: "center", marginTop: 6, marginBottom: 35 },
  mark: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 9,
  },
  brandName: { fontSize: 22, fontWeight: "700", letterSpacing: -0.4 },
  brandLocation: { marginTop: 4, fontSize: 12, letterSpacing: 1.8 },
  form: { width: "100%" },
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "700",
    letterSpacing: -0.7,
  },
  description: { fontSize: 15, lineHeight: 21, marginTop: 4, marginBottom: 18 },
  errorBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
  },
  errorCopy: { flex: 1 },
  errorTitle: { fontSize: 14, lineHeight: 19, fontWeight: "700" },
  errorMessage: { fontSize: 13, lineHeight: 19, marginTop: 2 },
  fieldWrap: { marginBottom: 16 },
  label: { fontSize: 13, lineHeight: 18, fontWeight: "600", marginBottom: 6 },
  field: {
    height: 52,
    borderRadius: 14,
    borderWidth: 1.5,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 15,
  },
  input: { flex: 1, minWidth: 0, fontSize: 15, paddingVertical: 0 },
  passwordLabelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  link: { fontSize: 13, fontWeight: "600" },
  forgotPassword: { alignSelf: "flex-end", marginTop: -9, marginBottom: 6 },
  fieldError: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: -7,
    marginBottom: 14,
    paddingHorizontal: 2,
  },
  fieldErrorText: { fontSize: 13, lineHeight: 18 },
  submit: {
    minHeight: 52,
    height: 52,
    borderRadius: 14,
    marginTop: 7,
    shadowOpacity: 0,
    elevation: 0,
  },
  submitText: { fontSize: 15, fontWeight: "700" },
  switchText: { fontSize: 14, textAlign: "center", marginTop: 21 },
  desktopTitle: { fontSize: 24, lineHeight: 30, fontWeight: "800", letterSpacing: -0.5 },
  desktopDescription: { fontSize: 12, lineHeight: 18, marginTop: 2, marginBottom: 16 },
  desktopFieldWrap: { marginBottom: 12 },
  desktopLabel: { fontSize: 11, lineHeight: 15, marginBottom: 4 },
  desktopField: { height: 42, borderRadius: 10, borderWidth: 1, paddingHorizontal: 12 },
  desktopForgotPassword: { alignSelf: "flex-end", marginTop: -7, marginBottom: 12 },
  desktopSubmit: { minHeight: 40, height: 40, borderRadius: 10, marginTop: 2, shadowOpacity: 0, elevation: 0 },
  desktopSubmitText: { fontSize: 13, fontWeight: "700" },
});
