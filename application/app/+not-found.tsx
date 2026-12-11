import { useEffect } from "react";
import { MaterialIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { MemberWebHeader } from "../src/components/common/MemberAccountShell";
import { useTheme } from "../src/hooks/useTheme";
import { useAuthStore } from "../src/store/auth.store";
import { useThemeStore } from "../src/store/theme.store";

export default function NotFoundScreen() {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const isDesktop = Platform.OS === "web" && width >= 1100;
  const { user, isLoading, hydrate } = useAuthStore();
  const themeHydrated = useThemeStore((state) => state.hasHydrated);
  const hydrateTheme = useThemeStore((state) => state.hydrate);

  useEffect(() => {
    if (isLoading || !themeHydrated) {
      void Promise.all([
        isLoading ? hydrate() : Promise.resolve(),
        themeHydrated ? Promise.resolve() : hydrateTheme(),
      ]);
    }
  }, [hydrate, hydrateTheme, isLoading, themeHydrated]);

  if (isLoading || !themeHydrated) return null;

  const showHeader = isDesktop && Boolean(user);

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      {showHeader ? <MemberWebHeader /> : null}
      <View style={[styles.content, showHeader && styles.contentWithHeader]}>
        <Text style={[styles.code, isDesktop && styles.desktopCode, { color: theme.primary }]}>404</Text>
        <Text style={[styles.title, { color: theme.foreground }]}>Page not found</Text>
        <Text style={[styles.description, { color: theme.muted }]}>
          The page you are looking for does not exist or has moved.
        </Text>
        <View style={styles.actions}>
          <Pressable
            accessibilityRole="link"
            onPress={() => router.replace("/" as never)}
            style={[styles.action, { backgroundColor: theme.primary }]}
          >
            <Text style={styles.primaryActionText}>Back to home</Text>
          </Pressable>
          <Pressable
            accessibilityRole="link"
            onPress={() => router.push("/" as never)}
            style={[styles.action, styles.secondaryAction, { backgroundColor: theme.card, borderColor: theme.border }]}
          >
            <MaterialIcons name="fitness-center" size={17} color={theme.foreground} />
            <Text style={[styles.secondaryActionText, { color: theme.foreground }]}>Browse gyms</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 },
  contentWithHeader: { paddingTop: 64 },
  code: { fontSize: 84, lineHeight: 98, fontWeight: "800", letterSpacing: -3 },
  desktopCode: { fontSize: 108, lineHeight: 122 },
  title: { fontSize: 28, lineHeight: 36, fontWeight: "700", textAlign: "center", marginTop: 4 },
  description: { fontSize: 15, lineHeight: 22, textAlign: "center", marginTop: 6 },
  actions: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 12, marginTop: 28 },
  action: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 10, paddingHorizontal: 18 },
  secondaryAction: { borderWidth: 1 },
  primaryActionText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
  secondaryActionText: { fontSize: 14, fontWeight: "600" },
});
