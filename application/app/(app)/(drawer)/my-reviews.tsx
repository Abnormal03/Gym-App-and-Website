import { useCallback, useState } from "react";
import {
  ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text,
  TouchableOpacity, View, Platform, useWindowDimensions,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { MaterialIcons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../../../src/hooks/useTheme";
import { reviewService } from "../../../src/services/review.service";
import type { MemberReview } from "../../../src/types/review.types";
import type { ThemePalette } from "../../../src/constants/colors";
import { MemberAccountShell } from "../../../src/components/common/MemberAccountShell";
import { getUserErrorMessage } from "../../../src/utils/apiError";

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("en-ET", {
    timeZone: "Africa/Addis_Ababa", dateStyle: "medium",
  });

export default function MyReviewsScreen() {
  const { width } = useWindowDimensions();
  const desktopWeb = Platform.OS === "web" && width >= 1100;
  const router = useRouter();
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const [reviews, setReviews] = useState<MemberReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (refresh = false) => {
    refresh ? setRefreshing(true) : setLoading(true);
    setError(null);
    try { setReviews(await reviewService.getMine()); }
    catch (requestError) {
      setError(getUserErrorMessage(requestError, "Your reviews could not be loaded. Please try again."));
    } finally { setLoading(false); setRefreshing(false); }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  return (
    <MemberAccountShell section="reviews" title="My ratings and reviews" subtitle="Reviews you've submitted for completed sessions">
    <SafeAreaView style={styles.safe}>
      {!desktopWeb ? <View style={styles.header}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.canGoBack() ? router.back() : router.replace("/(drawer)/(tabs)/profile")} style={styles.back}>
          <MaterialIcons name="arrow-back" size={22} color={theme.foreground} />
        </TouchableOpacity>
        <View style={styles.headerCopy}>
          <Text style={styles.title}>My ratings and reviews</Text>
          <Text style={styles.subtitle}>Reviews you've submitted for completed sessions</Text>
        </View>
      </View> : null}
      <ScrollView contentContainerStyle={[styles.content, desktopWeb && styles.desktopContent]} refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={theme.primary} />
      }>
        {loading ? (
          <View style={styles.state}><ActivityIndicator size="large" color={theme.primary} /><Text style={styles.muted}>Loading your reviews…</Text></View>
        ) : error ? (
          <View style={styles.state}>
            <MaterialIcons name="error-outline" size={36} color={theme.error} />
            <Text style={styles.error}>{error}</Text>
            <TouchableOpacity onPress={() => void load()} style={styles.retry}><Text style={styles.retryText}>Try again</Text></TouchableOpacity>
          </View>
        ) : reviews.length === 0 ? (
          <View style={styles.state}>
            <MaterialIcons name="rate-review" size={40} color={theme.subtle} />
            <Text style={styles.emptyTitle}>No reviews yet</Text>
            <Text style={styles.muted}>After a provider completes your session, leave a rating from My Sessions.</Text>
          </View>
        ) : (
          <View style={desktopWeb ? styles.desktopReviewGrid : undefined}>
            {reviews.map((review) => (
          <View key={review.id} style={[styles.card, desktopWeb && styles.desktopCard]}>
            <View style={styles.providerRow}>
              <View style={styles.avatar}><Text style={styles.avatarText}>{review.provider.name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}</Text></View>
              <View style={styles.providerCopy}>
                <Text style={styles.providerName}>{review.provider.name}</Text>
                <View style={styles.providerType}><Text style={styles.providerTypeText}>{review.provider.type.replace(/_/g, " ")}</Text></View>
              </View>
              <View style={styles.rating}><MaterialIcons name="star" size={15} color={theme.star} /><Text style={styles.ratingText}>{review.rating}/5</Text></View>
            </View>
            <Text style={styles.sessionMeta}>{review.session.booking.gym.name}{review.session.booking.package ? " · " + review.session.booking.package.name : ""}</Text>
            {review.comment ? <Text style={styles.comment}>{review.comment}</Text> : <Text style={styles.noComment}>No written comment</Text>}
            <Text style={styles.reviewDate}>Session {formatDate(review.session.startsAt)} · Reviewed {formatDate(review.createdAt)}</Text>
          </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
    </MemberAccountShell>
  );
}

const createStyles = (theme: ThemePalette) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.background },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16 },
  back: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border },
  headerCopy: { flex: 1 },
  title: { color: theme.foreground, fontSize: 20, lineHeight: 24, fontWeight: "700" },
  subtitle: { color: theme.muted, fontSize: 13, lineHeight: 18, marginTop: 2 },
  content: { paddingHorizontal: 20, paddingTop: 0, paddingBottom: 32, flexGrow: 1, gap: 12 },
  desktopContent: { paddingHorizontal: 0, paddingBottom: 32 },
  desktopReviewGrid: { flexDirection: "row", flexWrap: "wrap", alignItems: "flex-start", gap: 16 },
  state: { flex: 1, minHeight: 250, alignItems: "center", justifyContent: "center", padding: 24, gap: 12 },
  muted: { color: theme.muted, textAlign: "center", lineHeight: 20 },
  error: { color: theme.error, textAlign: "center" },
  emptyTitle: { color: theme.foreground, fontSize: 18, fontWeight: "700" },
  retry: { backgroundColor: theme.primary, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10 },
  retryText: { color: "#FFFFFF", fontWeight: "700" },
  card: { padding: 16, borderRadius: 16, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.card },
  desktopCard: { flexBasis: "48%", flexGrow: 1, minWidth: 320 },
  providerRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: theme.soft },
  avatarText: { color: theme.primary, fontSize: 14, fontWeight: "600" },
  providerCopy: { flex: 1, minWidth: 0 },
  providerName: { color: theme.foreground, fontSize: 16, fontWeight: "600" },
  providerType: { alignSelf: "flex-start", marginTop: 2, paddingHorizontal: 10, height: 20, justifyContent: "center", borderRadius: 12, backgroundColor: theme.soft },
  providerTypeText: { color: theme.primary, fontSize: 11, fontWeight: "500", textTransform: "capitalize" },
  rating: { flexDirection: "row", alignItems: "center", gap: 4, height: 28, paddingHorizontal: 10, borderRadius: 14, backgroundColor: theme.starBackground },
  ratingText: { color: theme.starText, fontSize: 13, fontWeight: "700" },
  sessionMeta: { color: theme.muted, fontSize: 13, lineHeight: 18, marginTop: 12 },
  comment: { color: theme.foreground, fontSize: 15, lineHeight: 22.5, marginTop: 8 },
  reviewDate: { color: theme.muted, fontSize: 12, lineHeight: 17, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: theme.border },
  noComment: { color: theme.subtle, fontSize: 12, fontStyle: "italic" },
});
