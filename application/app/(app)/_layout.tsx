import { useEffect } from "react";
import { Alert, Platform, StyleSheet, View, useWindowDimensions } from "react-native";
import { Stack, useGlobalSearchParams, useRouter, useSegments } from "expo-router";
import { useAuthStore } from "../../src/store/auth.store";
import { useBookingStore } from "../../src/store/booking.store";
import { useThemeStore } from "../../src/store/theme.store";
import { useTheme } from "../../src/hooks/useTheme";
import { currentInternalPath, safeReturnTo } from "../../src/utils/safeReturnTo";
import { MemberWebHeader } from "../../src/components/common/MemberAccountShell";
import { getUserErrorMessage } from "../../src/utils/apiError";

export default function AppLayout() {
  const { user, isLoading, hydrate } = useAuthStore();
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const themeHydrated = useThemeStore((state) => state.hasHydrated);
  const hydrateTheme = useThemeStore((state) => state.hydrate);
  const {
    loadPendingBooking,
    savePendingBooking,
    hydratePendingAddons,
  } = useBookingStore();
  const router = useRouter();
  const segments = useSegments();
  const params = useGlobalSearchParams<{ returnTo?: string | string[] }>();
  const requestedReturnTo = Array.isArray(params.returnTo) ? params.returnTo[0] : params.returnTo;
  const isAuthRoute = segments.includes("(auth)");
  const showWebHeader = Platform.OS === "web" && width >= 960 && Boolean(user) && !isAuthRoute;

  useEffect(() => {
    void Promise.all([hydrate(), hydrateTheme()]);
  }, []);

  useEffect(() => {
    if (isLoading) return;

    const inAuthGroup = segments.includes("(auth)");

    if (!user && !inAuthGroup) {
      const returnTo = currentInternalPath();
      router.replace(returnTo
        ? { pathname: "/(auth)/login", params: { returnTo } }
        : "/(auth)/login");
      return;
    }

    if (user && inAuthGroup) {
      router.replace((safeReturnTo(requestedReturnTo) || "/(drawer)/(tabs)") as never);
      return;
    }

    if (user) {
      checkForPendingBooking();
    }
  }, [user, isLoading, requestedReturnTo]);

  const checkForPendingBooking = async () => {
    try {
      await hydratePendingAddons();
      const pending = await loadPendingBooking();
      if (!pending) return;

      const isExpired = new Date() > new Date(pending.expiresAt);
      if (isExpired) {
        return;
      }

      await savePendingBooking(pending);
      router.replace(
        pending.txRef
          ? `/booking/confirmation?tx_ref=${encodeURIComponent(pending.txRef)}`
          : "/booking/payment",
      );
    } catch (error) {
      Alert.alert(
        "Unable to restore booking",
        getUserErrorMessage(error, "Your pending booking could not be restored. Check My Bookings and try again."),
      );
    }
  };

  if (isLoading || !themeHydrated) return null;

  return (
    <View style={[styles.appContainer, { backgroundColor: theme.background }]}>
      {showWebHeader ? <MemberWebHeader /> : null}
      <View style={[
        styles.routeContent,
        { backgroundColor: theme.background },
        isAuthRoute && styles.fullWidthRouteContent,
        showWebHeader && styles.routeContentWithHeader,
      ]}>
        <Stack screenOptions={{ headerShown: false, animation: "fade_from_bottom", animationDuration: 220 }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  appContainer: { flex: 1, position: "relative" },
  routeContent: { flex: 1, width: "100%", maxWidth: 1960, alignSelf: "center" },
  fullWidthRouteContent: { maxWidth: "100%" },
  routeContentWithHeader: { paddingTop: 64 },
});
