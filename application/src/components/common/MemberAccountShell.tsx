import { MaterialCommunityIcons, MaterialIcons } from "@expo/vector-icons";
import { usePathname, useRouter } from "expo-router";
import { ReactNode, useEffect, useState } from "react";
import { Image, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { confirmAction } from "../../utils/confirmAction";
import { useAuthStore } from "../../store/auth.store";
import { useTheme } from "../../hooks/useTheme";

const WEB_TABS = [
  { label: "Home", href: "/(drawer)/(tabs)/", icon: "home" as const },
  { label: "Feed", href: "/(drawer)/(tabs)/feed", icon: "grid-view" as const },
  { label: "Bookings", href: "/(drawer)/(tabs)/bookings", icon: "calendar-today" as const },
  { label: "Chats", href: "/(drawer)/(tabs)/chats", icon: "chat-bubble-outline" as const },
  { label: "Profile", href: "/(drawer)/(tabs)/profile", icon: "person-outline" as const },
];

type AccountSection = "profile" | "sessions" | "payments" | "reviews" | "settings";

export function MemberWebHeader() {
  const { theme } = useTheme();
  const router = useRouter();
  const pathname = usePathname().replace(/\/+$/, "") || "/";
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const initials = user?.name?.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "U";
  const accountLinks = [
    { label: "Profile", icon: "person-outline" as const, href: "/(drawer)/(tabs)/profile" },
    { label: "My sessions", icon: "schedule" as const, href: "/sessions" },
    { label: "Payment history", icon: "credit-card" as const, href: "/payment-history" },
    { label: "My ratings and reviews", icon: "star" as const, href: "/my-reviews" },
    { label: "Settings", icon: "wb-sunny" as const, href: "/settings" },
    { label: "Help and support", icon: "help-outline" as const, href: "/settings" },
  ];
  useEffect(() => {
    setProfileMenuOpen(false);
  }, [pathname]);

  const handleLogout = () => confirmAction(
    "Log Out",
    "Are you sure you want to log out?",
    "Log Out",
    async () => {
      await logout();
      router.replace("/");
    },
  );

  return (
    <View style={[styles.webHeader, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
      <View style={styles.webHeaderInner}>
        <Pressable accessibilityRole="link" onPress={() => router.navigate("/(drawer)/(tabs)/" as never)} style={styles.webBrand}>
          <View style={[styles.webBrandMark, { backgroundColor: theme.primary }]}><MaterialCommunityIcons name="dumbbell" size={20} color="#FFFFFF" /></View>
          <Text style={[styles.webBrandText, { color: theme.foreground }]}>Gym Platform</Text>
        </Pressable>
        <View style={styles.webNav}>
          {WEB_TABS.map((item) => {
            const profileArea = ["profile", "sessions", "payment-history", "my-reviews", "settings"].some((route) => pathname.endsWith(`/${route}`));
            const active = item.label === "Home"
              ? pathname === "/" || pathname.endsWith("/index") || pathname.startsWith("/gym/")
              : item.label === "Profile" ? profileArea
              : pathname.endsWith(`/${item.label.toLowerCase()}`) || pathname.includes(`/${item.label.toLowerCase()}/`);
            return (
              <Pressable key={item.label} accessibilityRole="link" accessibilityState={{ selected: active }} onPress={() => router.navigate(item.href as never)} style={[styles.webNavItem, active && { backgroundColor: theme.soft }]}>
                <MaterialIcons name={item.icon} size={18} color={active ? theme.primary : theme.muted} />
                <Text style={[styles.webNavLabel, { color: active ? theme.primary : theme.muted }]}>{item.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <Pressable accessibilityRole="button" onPress={() => router.push("/chatbot")} style={[styles.webAiButton, { backgroundColor: theme.primary }]}>
          <MaterialIcons name="auto-awesome" size={16} color="#FFFFFF" /><Text style={styles.webAiText}>Ask AI</Text>
        </Pressable>
        <View style={styles.webProfileWrap}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open profile menu"
            accessibilityState={{ expanded: profileMenuOpen }}
            onPress={() => setProfileMenuOpen((open) => !open)}
            style={styles.webProfileTrigger}
          >
            <View style={[styles.webAvatar, { backgroundColor: theme.soft }]}>
              {user?.photoUrl ? <Image source={{ uri: user.photoUrl }} style={styles.webAvatarImage} /> : <Text style={[styles.webAvatarText, { color: theme.primary }]}>{initials}</Text>}
            </View>
            <MaterialIcons name={profileMenuOpen ? "keyboard-arrow-up" : "keyboard-arrow-down"} size={20} color={theme.muted} />
          </Pressable>
          {profileMenuOpen ? (
            <View style={[styles.webProfileMenu, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <View style={styles.webProfileSummary}>
                <View style={[styles.webMenuAvatar, { backgroundColor: theme.soft }]}>
                  {user?.photoUrl ? <Image source={{ uri: user.photoUrl }} style={styles.webAvatarImage} /> : <Text style={[styles.webAvatarText, { color: theme.primary }]}>{initials}</Text>}
                </View>
                <View style={styles.webProfileCopy}>
                  <Text numberOfLines={1} style={[styles.webProfileName, { color: theme.foreground }]}>{user?.name ?? "Member"}</Text>
                  <Text numberOfLines={1} style={[styles.webProfileEmail, { color: theme.muted }]}>{user?.email ?? ""}</Text>
                </View>
              </View>
              <View style={[styles.webMenuDivider, { backgroundColor: theme.border }]} />
              {accountLinks.map((item) => (
                <Pressable
                  key={item.label}
                  accessibilityRole="link"
                  onPress={() => {
                    setProfileMenuOpen(false);
                    router.navigate(item.href as never);
                  }}
                  style={styles.webMenuItem}
                >
                  <MaterialIcons name={item.icon} size={20} color={theme.foreground} />
                  <Text style={[styles.webMenuLabel, { color: theme.foreground }]}>{item.label}</Text>
                </Pressable>
              ))}
              <View style={[styles.webMenuDivider, { backgroundColor: theme.border }]} />
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setProfileMenuOpen(false);
                  handleLogout();
                }}
                style={styles.webMenuItem}
              >
                <MaterialIcons name="logout" size={20} color={theme.error} />
                <Text style={[styles.webMenuLabel, { color: theme.error }]}>Log out</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}

export function MemberAccountShell({ title, subtitle, children }: { section: AccountSection; title: string; subtitle?: string; children: ReactNode }) {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const desktop = Platform.OS === "web" && width >= 960;
  const compact = width < 2600;

  if (!desktop) return <>{children}</>;

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <View style={[styles.page, compact && styles.pageCompact]}>
        <View style={styles.main}>
          <View style={[styles.heading, compact && styles.headingCompact]}>
            <Text style={[styles.title, compact && styles.titleCompact, { color: theme.foreground }]}>{title}</Text>
            {subtitle ? <Text style={[styles.subtitle, compact && styles.subtitleCompact, { color: theme.muted }]}>{subtitle}</Text> : null}
          </View>
          <View style={styles.content}>{children}</View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  page: { flex: 1, width: "100%", maxWidth: 1960, alignSelf: "center", paddingHorizontal: 32, paddingTop: 48, paddingBottom: 32 },
  pageCompact: { paddingHorizontal: 24, paddingTop: 36 },
  main: { flex: 1, width: "100%", minWidth: 0, alignSelf: "stretch" },
  heading: { marginBottom: 42 },
  headingCompact: { marginBottom: 26 },
  title: { fontSize: 64, lineHeight: 78, fontWeight: "800", letterSpacing: -1.2 },
  titleCompact: { fontSize: 44, lineHeight: 54 },
  subtitle: { fontSize: 23, lineHeight: 32, marginTop: 6 },
  subtitleCompact: { fontSize: 18, lineHeight: 25 },
  content: { flex: 1, minWidth: 0 },
  webHeader: { position: "absolute", top: 0, left: 0, right: 0, height: 64, zIndex: 20, borderBottomWidth: 1 },
  webHeaderInner: { width: "100%", maxWidth: 1960, height: 64, alignSelf: "center", flexDirection: "row", alignItems: "center", paddingHorizontal: 32, gap: 28 },
  webBrand: { flexDirection: "row", alignItems: "center", gap: 10 },
  webBrandMark: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  webBrandText: { fontSize: 17, fontWeight: "700" },
  webNav: { flex: 1, flexDirection: "row", alignItems: "center", gap: 4 },
  webNavItem: { minHeight: 38, flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 14, borderRadius: 10 },
  webNavLabel: { fontSize: 14, fontWeight: "600" },
  webAiButton: { minHeight: 38, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 16, borderRadius: 19 },
  webAiText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
  webAvatar: { width: 36, height: 36, borderRadius: 18, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  webAvatarImage: { width: "100%", height: "100%" },
  webAvatarText: { fontSize: 14, fontWeight: "700" },
  webProfileWrap: { position: "relative", zIndex: 50 },
  webProfileTrigger: { minHeight: 40, flexDirection: "row", alignItems: "center", gap: 5 },
  webProfileMenu: { position: "absolute", top: 48, right: 0, width: 300, borderWidth: 1, borderRadius: 16, padding: 10, zIndex: 100, elevation: 12, shadowColor: "#000000", shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.18, shadowRadius: 24 },
  webProfileSummary: { minHeight: 72, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 10 },
  webMenuAvatar: { width: 44, height: 44, borderRadius: 22, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  webProfileCopy: { flex: 1, minWidth: 0, gap: 3 },
  webProfileName: { fontSize: 15, fontWeight: "700" },
  webProfileEmail: { fontSize: 13 },
  webMenuDivider: { height: 1, marginVertical: 8 },
  webMenuItem: { minHeight: 46, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 10, borderRadius: 9 },
  webMenuLabel: { fontSize: 14, fontWeight: "500" },
});
