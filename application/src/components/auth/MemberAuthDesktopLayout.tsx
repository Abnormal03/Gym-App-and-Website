import type { ReactNode } from "react";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ThemeModeToggle } from "../common/ThemeModeToggle";
import { colors, type ThemeMode } from "../../constants/colors";

type Props = {
  mode: ThemeMode;
  heroTitle: string;
  heroDescription: string;
  children: ReactNode;
  footer: ReactNode;
  onToggleMode: (mode: ThemeMode) => void;
  formWidth?: number;
  heroTitleMaxWidth?: number;
  scale: number;
  fontScale?: number;
};

export const MEMBER_AUTH_FONT_SCALE = 1.15;

export const getMemberAuthScale = (width: number) =>
  Math.min(1.5, Math.max(1, width / 1360));

export function MemberAuthDesktopLayout({
  mode,
  heroTitle,
  heroDescription,
  children,
  footer,
  onToggleMode,
  formWidth = 390,
  heroTitleMaxWidth = 570,
  scale,
  fontScale = MEMBER_AUTH_FONT_SCALE,
}: Props) {
  const palette = colors[mode];

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: palette.soft }]}>
      <View
        style={[
          styles.heroPanel,
          {
            backgroundColor: palette.soft,
            paddingHorizontal: 42 * scale,
            paddingVertical: 40 * scale,
          },
        ]}
      >
        <View style={[styles.brand, { gap: 10 * scale }]}>
          <View
            style={[
              styles.brandMark,
              {
                backgroundColor: palette.primary,
                width: 34 * scale,
                height: 34 * scale,
                borderRadius: 10 * scale,
              },
            ]}
          >
            <MaterialCommunityIcons name="dumbbell" size={18 * scale} color="#FFFFFF" />
          </View>
          <Text
            style={[
              styles.brandName,
              { color: palette.foreground, fontSize: 18 * fontScale },
            ]}
          >
            Gym Platform
          </Text>
        </View>

        <View style={[styles.heroContent, { paddingVertical: 32 * scale }]}>
          <View
            style={[
              styles.eyebrow,
              { gap: 10 * scale, marginBottom: 18 * scale },
            ]}
          >
            <View
              style={[
                styles.eyebrowLine,
                {
                  backgroundColor: palette.primary,
                  width: 30 * scale,
                  height: 2 * scale,
                },
              ]}
            />
            <Text
              style={[
                styles.eyebrowText,
                {
                  color: palette.primary,
                  fontSize: 11 * fontScale,
                  letterSpacing: 1.7 * fontScale,
                },
              ]}
            >
              FOR MEMBERS
            </Text>
          </View>
          <Text
            style={[
              styles.heroTitle,
              {
                color: palette.foreground,
                maxWidth: heroTitleMaxWidth * scale,
                fontSize: 42 * fontScale,
                lineHeight: 47 * fontScale,
                letterSpacing: -1.2 * fontScale,
              },
            ]}
          >
            {heroTitle}
          </Text>
          <Text
            style={[
              styles.heroDescription,
              {
                color: palette.muted,
                maxWidth: 450 * scale,
                fontSize: 16 * fontScale,
                lineHeight: 24 * fontScale,
                marginTop: 16 * scale,
              },
            ]}
          >
            {heroDescription}
          </Text>

          <View
            style={[
              styles.divider,
              {
                backgroundColor: palette.border,
                marginTop: 34 * scale,
                marginBottom: 24 * scale,
              },
            ]}
          />
          <View style={[styles.benefits, { gap: 36 * scale }]}>
            {[
              { number: "01", label: "Book gyms" },
              { number: "02", label: "Add a coach" },
              { number: "03", label: "Chat with consultants" },
            ].map((item) => (
              <View
                key={item.number}
                style={[styles.benefit, { minWidth: 68 * scale }]}
              >
                <Text
                  style={[
                    styles.benefitNumber,
                    {
                      color: palette.foreground,
                      fontSize: 23 * fontScale,
                      lineHeight: 28 * fontScale,
                    },
                  ]}
                >
                  {item.number}
                </Text>
                <Text
                  style={[
                    styles.benefitLabel,
                    {
                      color: palette.muted,
                      fontSize: 12 * fontScale,
                      marginTop: 2 * scale,
                    },
                  ]}
                >
                  {item.label}
                </Text>
              </View>
            ))}
          </View>
        </View>

        <Text
          style={[
            styles.location,
            {
              color: palette.muted,
              fontSize: 11 * fontScale,
              letterSpacing: 1.2 * fontScale,
            },
          ]}
        >
          ADDIS ABABA · ETHIOPIA
        </Text>
      </View>

      <View style={[styles.formPanel, { backgroundColor: palette.background }]}>
        <View
          style={[
            styles.themeToggle,
            { top: 20 * scale, right: 26 * scale },
          ]}
        >
          <ThemeModeToggle
            mode={mode}
            compact
            onChangeMode={onToggleMode}
          />
        </View>
        <ScrollView
          contentContainerStyle={[styles.formPanelContent, { paddingHorizontal: 32 * scale, paddingVertical: 32 * scale }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View
            style={[
              styles.formCard,
              {
                backgroundColor: palette.card,
                borderColor: palette.border,
                maxWidth: formWidth * scale,
                borderRadius: 18 * scale,
                paddingHorizontal: 28 * scale,
                paddingVertical: 26 * scale,
              },
            ]}
          >
            {children}
          </View>
          <View
            style={[
              styles.footer,
              { maxWidth: 430 * scale, marginTop: 18 * scale },
            ]}
          >
            {footer}
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: "row", minHeight: "100%" },
  heroPanel: { flex: 1, paddingHorizontal: 42, paddingVertical: 40 },
  brand: { flexDirection: "row", alignItems: "center", gap: 10 },
  brandMark: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  brandName: { fontSize: 18, fontWeight: "700", letterSpacing: -0.3 },
  heroContent: { flex: 1, justifyContent: "center", paddingVertical: 32 },
  eyebrow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 18 },
  eyebrowLine: { width: 30, height: 2 },
  eyebrowText: { fontSize: 11, fontWeight: "700", letterSpacing: 1.7 },
  heroTitle: { maxWidth: 570, fontSize: 42, lineHeight: 47, fontWeight: "800", letterSpacing: -1.2 },
  heroDescription: { maxWidth: 450, fontSize: 16, lineHeight: 24, marginTop: 16 },
  divider: { height: 1, marginTop: 34, marginBottom: 24 },
  benefits: { flexDirection: "row", gap: 36 },
  benefit: { minWidth: 68 },
  benefitNumber: { fontSize: 23, lineHeight: 28, fontWeight: "700" },
  benefitLabel: { fontSize: 12, marginTop: 2 },
  location: { fontSize: 11, fontWeight: "700", letterSpacing: 1.2 },
  formPanel: { flex: 1, minWidth: 0 },
  themeToggle: { position: "absolute", zIndex: 1 },
  formPanelContent: { flexGrow: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32, paddingVertical: 32 },
  formCard: { width: "100%", borderRadius: 18, borderWidth: 1, paddingHorizontal: 28, paddingVertical: 26 },
  footer: { width: "100%", maxWidth: 430, alignItems: "center", marginTop: 18 },
});
