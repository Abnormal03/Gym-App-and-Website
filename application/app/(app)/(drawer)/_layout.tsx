// app/(drawer)/_layout.tsx
import { View, Text, TouchableOpacity, StyleSheet, Image, Platform, useWindowDimensions } from "react-native";
import { Drawer, DrawerContentScrollView } from "expo-router/drawer";
import { usePathname, useRouter } from "expo-router";
import { useAuthStore } from "../../../src/store/auth.store";
import { useTheme } from "../../../src/hooks/useTheme";
import type { ThemePalette } from "../../../src/constants/colors";
import React from "react";
import { MaterialCommunityIcons, MaterialIcons } from "@expo/vector-icons";
import { confirmAction } from "../../../src/utils/confirmAction";

// Define props locally — no longer imported from @react-navigation/drawer
interface DrawerContentProps {
  navigation: {
    closeDrawer: () => void;
  };
}

type DrawerIconName = React.ComponentProps<typeof MaterialIcons>["name"];

function DrawerContent({ navigation }: DrawerContentProps) {
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const { theme } = useTheme();

  const pathName = usePathname();
  const userInitials =
    user?.name
      ?.trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("") || "U";

  const navigate = (path: string) => {
    // Let the drawer navigator close itself as it switches routes. Dispatching
    // closeDrawer and a root push together can leave native and JS nav state out
    // of sync on Android's native stack.
    router.navigate(path as any);
  };

  const handleLogout = async () => {
    confirmAction(
      "Log Out",
      "Are you sure you want to log out?",
      "Log Out",
      async () => {
        navigation.closeDrawer();
        await logout();
        router.replace(Platform.OS === "web" ? "/" : "/(auth)/login");
      },
    );
  };

  if (Platform.OS !== "web") {
    return (
      <DrawerContentScrollView
        contentContainerStyle={[styles.mobileDrawerContainer, { backgroundColor: theme.card }]}
      >
        <View style={styles.mobileBrandRow}>
          <View style={styles.mobileBrand}>
            <View style={[styles.mobileBrandMark, { backgroundColor: theme.primary }]}>
              <MaterialCommunityIcons name="dumbbell" size={19} color="#FFFFFF" />
            </View>
            <Text style={[styles.mobileBrandText, { color: theme.foreground }]}>Gym Platform</Text>
          </View>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Close navigation menu"
            onPress={navigation.closeDrawer}
            style={styles.mobileClose}
          >
            <MaterialIcons name="close" size={22} color={theme.foreground} />
          </TouchableOpacity>
        </View>

        <View style={[styles.mobileUserCard, { backgroundColor: theme.background, borderColor: theme.border }]}>
          <View style={[styles.mobileAvatar, { backgroundColor: `${theme.primary}18` }]}>
            {user?.photoUrl ? (
              <Image source={{ uri: user.photoUrl }} style={styles.avatarImage} />
            ) : (
              <Text style={[styles.avatarInitial, { color: theme.primary }]}>{userInitials}</Text>
            )}
          </View>
          <View style={styles.userDetails}>
            <Text style={[styles.userName, { color: theme.foreground }]} numberOfLines={1}>{user?.name ?? "User"}</Text>
            <Text style={[styles.userEmail, { color: theme.muted }]} numberOfLines={1}>{user?.email ?? ""}</Text>
          </View>
          <MaterialIcons name="chevron-right" size={22} color={theme.muted} />
        </View>

        <Text style={[styles.mobileSectionTitle, { color: theme.muted }]}>MENU</Text>
        <View style={styles.mobileNavSection}>
          <DrawerItem icon="home" currentPath={pathName} path="/" label="Home" onPress={() => navigate("/(drawer)/(tabs)/")} theme={theme} />
          <DrawerItem icon="grid-view" currentPath={pathName} path="feed" label="Feed" onPress={() => navigate("/(drawer)/(tabs)/feed")} theme={theme} />
          <DrawerItem icon="calendar-today" currentPath={pathName} path="bookings" label="Bookings" onPress={() => navigate("/(drawer)/(tabs)/bookings")} theme={theme} />
          <DrawerItem icon="chat-bubble-outline" currentPath={pathName} path="chats" label="Chats" onPress={() => navigate("/(drawer)/(tabs)/chats")} theme={theme} />
          <DrawerItem icon="person-outline" currentPath={pathName} path="profile" label="Profile" onPress={() => navigate("/(drawer)/(tabs)/profile")} theme={theme} />
        </View>

        <Text style={[styles.mobileSectionTitle, styles.mobileAccountTitle, { color: theme.muted }]}>ACCOUNT</Text>
        <View style={styles.mobileNavSection}>
          <DrawerItem icon="fitness-center" path="sessions" currentPath={pathName} label="My Sessions" onPress={() => navigate("/sessions")} theme={theme} />
          <DrawerItem icon="receipt-long" path="payment-history" currentPath={pathName} label="Payment History" onPress={() => navigate("/payment-history")} theme={theme} />
          <DrawerItem icon="rate-review" path="my-reviews" currentPath={pathName} label="My Ratings & Reviews" onPress={() => navigate("/my-reviews")} theme={theme} />
          <DrawerItem icon="settings" path="settings" currentPath={pathName} label="Settings" onPress={() => navigate("/settings")} theme={theme} />
          <DrawerItem icon="help-outline" label="Help & Support" onPress={() => navigate("/settings")} theme={theme} />
          <DrawerItem icon="description" label="Terms of Service" onPress={() => navigate("/settings")} theme={theme} />
          <DrawerItem icon="lock-outline" label="Privacy Policy" onPress={() => navigate("/settings")} theme={theme} />
        </View>

        <View style={[styles.mobileLogoutSection, { borderTopColor: theme.border }]}>
          <TouchableOpacity onPress={handleLogout} style={styles.mobileLogoutBtn}>
            <MaterialIcons name="logout" size={21} color={theme.error} />
            <Text style={[styles.logoutText, { color: theme.error }]}>Log Out</Text>
          </TouchableOpacity>
        </View>
      </DrawerContentScrollView>
    );
  }

  return (
    <DrawerContentScrollView
      contentContainerStyle={[
        styles.drawerContainer,
        { backgroundColor: theme.card },
      ]}
    >
      {/* User Info Header */}
      <View style={[styles.userSection, { borderBottomColor: theme.border }]}>
        <View
          style={[
            styles.avatarCircle,
            {
              backgroundColor: `${theme.primary}18`,
            },
          ]}
        >
          {user?.photoUrl ? (
            <Image source={{ uri: user.photoUrl }} style={styles.avatarImage} />
          ) : (
            <Text style={[styles.avatarInitial, { color: theme.primary }]}>
              {userInitials}
            </Text>
          )}
        </View>
        <View style={styles.userDetails}>
          <Text
            style={[styles.userName, { color: theme.foreground }]}
            numberOfLines={1}
          >
            {user?.name ?? "User"}
          </Text>
          <Text
            style={[styles.userEmail, { color: theme.muted }]}
            numberOfLines={1}
          >
            {user?.email ?? ""}
          </Text>
        </View>
      </View>

      {/* Main Navigation */}
      <View style={styles.navSection}>
        <DrawerItem
          icon="home"
          currentPath={pathName}
          path="/"
          label="Home"
          onPress={() => navigate("/(drawer)/(tabs)/")}
          theme={theme}
        />
        <DrawerItem
          icon="calendar-today"
          path="bookings"
          currentPath={pathName}
          label="My Bookings"
          onPress={() => navigate("/(drawer)/(tabs)/bookings")}
          theme={theme}
        />
        <DrawerItem
          icon="fitness-center"
          path="sessions"
          currentPath={pathName}
          label="My Sessions"
          onPress={() => navigate("/sessions")}
          theme={theme}
        />
        <DrawerItem
          icon="receipt-long"
          path="payment-history"
          currentPath={pathName}
          label="Payment History"
          onPress={() => navigate("/payment-history")}
          theme={theme}
        />
        <DrawerItem
          icon="rate-review"
          path="my-reviews"
          currentPath={pathName}
          label="My Ratings & Reviews"
          onPress={() => navigate("/my-reviews")}
          theme={theme}
        />
      </View>

      <View style={[styles.divider, { backgroundColor: theme.border }]} />

      {/* Secondary */}
      <View style={styles.navSection}>
        <DrawerItem
          icon="settings"
          label="Settings"
          path="settings"
          currentPath={pathName}
          onPress={() => navigate("/settings")}
          theme={theme}
        />
        <DrawerItem
          icon="help-outline"
          label="Help & Support"
          onPress={() => navigate("/settings")}
          theme={theme}
        />
        <DrawerItem
          icon="description"
          label="Terms of Service"
          onPress={() => navigate("/settings")}
          theme={theme}
        />
        <DrawerItem
          icon="lock-outline"
          label="Privacy Policy"
          onPress={() => navigate("/settings")}
          theme={theme}
        />
      </View>

      {/* Logout */}
      <View style={styles.logoutSection}>
        <View style={[styles.divider, { backgroundColor: theme.border }]} />
        <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn}>
          <MaterialIcons name="logout" size={21} color={theme.error} />
          <Text style={[styles.logoutText, { color: theme.error }]}>
            Log Out
          </Text>
        </TouchableOpacity>
      </View>
    </DrawerContentScrollView>
  );
}

const DrawerItem = ({
  icon,
  label,
  onPress,
  theme,
  currentPath,
  path,
}: {
  icon: DrawerIconName;
  label: string;
  onPress: () => void;
  theme: ThemePalette;
  currentPath?: string;
  path?: string;
}) => {
  const pathname = currentPath ?? "";
  const isActive = path
    ? path === "/"
      ? pathname === "/" || pathname.endsWith("/(tabs)")
      : pathname.endsWith(`/${path}`)
    : false;

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityState={{ selected: isActive }}
      onPress={onPress}
      style={[
        styles.drawerItem,
        isActive && {
          backgroundColor: `${theme.primary}18`,
        },
      ]}
    >
      <View style={[styles.drawerItemIcon, { backgroundColor: "transparent" }]}>
        <MaterialIcons
          name={icon}
          size={21}
          color={isActive ? theme.primary : theme.muted}
        />
      </View>
      <Text
        style={[
          styles.drawerItemLabel,
          { color: isActive ? theme.primary : theme.foreground },
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
};

export default function DrawerLayout() {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const isDesktopWeb = Platform.OS === "web" && width >= 1100;

  return (
    <Drawer
      drawerContent={(props) => <DrawerContent {...props} />}
      screenOptions={{
        headerShown: false,
        drawerType: "front",
        drawerStyle: {
          display: isDesktopWeb ? "none" : "flex",
          width: width >= 1100 ? 340 : "80%",
          backgroundColor: theme.card,
          borderRightColor: theme.border,
          borderRightWidth: 1,
          elevation: 14,
        },
        overlayColor: "rgba(0,0,0,0.48)",
        swipeEnabled: !isDesktopWeb,
        swipeEdgeWidth: isDesktopWeb ? 0 : 24,
      }}
    />
  );
}

const styles = StyleSheet.create({
  drawerContainer: {
    flexGrow: 1,
    paddingTop: 56,
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  mobileDrawerContainer: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 16,
  },
  mobileBrandRow: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 22,
  },
  mobileBrand: { flexDirection: "row", alignItems: "center", gap: 10 },
  mobileBrandMark: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  mobileBrandText: { fontSize: 17, fontWeight: "700" },
  mobileClose: { width: 38, height: 38, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  mobileUserCard: { minHeight: 78, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 13, borderRadius: 14, borderWidth: 1, marginBottom: 26 },
  mobileAvatar: { width: 46, height: 46, borderRadius: 23, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  mobileSectionTitle: { fontSize: 11, fontWeight: "700", letterSpacing: 1.1, marginBottom: 8, marginLeft: 8 },
  mobileAccountTitle: { marginTop: 20 },
  mobileNavSection: { gap: 3 },
  mobileLogoutSection: { borderTopWidth: StyleSheet.hairlineWidth, marginTop: "auto", paddingTop: 12 },
  mobileLogoutBtn: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 15, paddingHorizontal: 12 },

  userSection: {
    minHeight: 77,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginHorizontal: 6,
    paddingBottom: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  avatarCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
  avatarImage: { width: 56, height: 56, borderRadius: 28 },
  avatarInitial: { fontSize: 18, fontWeight: "600" },
  userDetails: { flex: 1, minWidth: 0 },
  userName: { fontSize: 20, fontWeight: "700", marginBottom: 1 },
  userEmail: { fontSize: 16 },

  divider: { height: StyleSheet.hairlineWidth, marginHorizontal: 6 },
  navSection: { paddingVertical: 0, marginTop: 12 },

  drawerItem: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 48,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginHorizontal: 0,
    marginTop: 4,
    borderRadius: 12,
    gap: 14,
  },
  drawerItemIcon: {
    width: 20,
    height: 24,
    borderRadius: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  drawerItemLabel: { fontSize: 16, fontWeight: "500" },

  logoutSection: { marginTop: "auto", paddingBottom: 0 },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 48,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginHorizontal: 0,
    marginTop: 12,
    borderRadius: 10,
    gap: 14,
  },
  logoutText: { fontSize: 16, fontWeight: "600" },
});
