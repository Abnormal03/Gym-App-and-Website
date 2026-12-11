import { useEffect } from "react";
import { Platform } from "react-native";
import { useRouter } from "expo-router";
import { useAuthStore } from "../src/store/auth.store";
import { useThemeStore } from "../src/store/theme.store";
import { MemberLandingPage } from "../src/components/landing/MemberLandingPage";

export default function IndexRoute() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const isLoading = useAuthStore((state) => state.isLoading);
  const hydrate = useAuthStore((state) => state.hydrate);
  const hasThemeHydrated = useThemeStore((state) => state.hasHydrated);
  const hydrateTheme = useThemeStore((state) => state.hydrate);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (Platform.OS === "web") {
      void hydrateTheme();
    }
  }, [hydrateTheme]);

  useEffect(() => {
    if (isLoading) return;

    if (Platform.OS !== "web") {
      router.replace(
        user
          ? ("/(app)/(drawer)/(tabs)" as never)
          : ("/(app)/(auth)/login" as never),
      );
      return;
    }

    if (user) {
      router.replace("/(app)/(drawer)/(tabs)" as never);
    }
  }, [isLoading, router, user]);

  if (Platform.OS !== "web" || isLoading || user || !hasThemeHydrated) {
    return null;
  }

  return <MemberLandingPage />;
}
