import { useState } from "react";
import {
  Alert,
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { WebView } from "react-native-webview";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { ScreenHeader } from "../common/ScreenHeader";
import type { ThemePalette } from "../../constants/colors";
import { useProviderDetails } from "../../hooks/useProviderDetails";
import { useProviderReviews } from "../../hooks/useProviderReviews";
import { useTheme } from "../../hooks/useTheme";
import { ProviderType } from "../../types/gym.types";
import { ProviderDetailSkeleton } from "../gym/SkeletonLoading";
import { youtubeEmbedUrl, youtubeThumbnailUrl } from "../../utils/youtube";
import { VideoReportSheet } from "../videos/VideoReportSheet";
import { providerService } from "../../services/provider.service";
import { useRouter } from "expo-router";
import { BASE_URL } from "../../services/localBaseUrl";

type ProviderProfileScreenProps = {
  providerId: number | null;
  type: ProviderType;
};

export function ProviderProfileScreen({
  providerId,
  type,
}: ProviderProfileScreenProps) {
  const { theme } = useTheme();
  const router = useRouter();
  const styles = createStyles(theme);
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [introPlaying, setIntroPlaying] = useState(false);
  const [reportIntro, setReportIntro] = useState(false);
  const { provider, loading, error, refetch } = useProviderDetails(
    providerId,
    type,
  );
  const {
    reviews,
    loading: reviewsLoading,
    error: reviewsError,
  } = useProviderReviews(provider?.id ?? null);
  const title =
    type === "TRAINER"
      ? "Trainer Profile"
      : type === "PHYSIOTHERAPIST"
        ? "Physiotherapist Profile"
        : "Nutrition Consultant Profile";
  const specialtyLabel =
    provider?.specializations.join(" · ") ||
    (type === "TRAINER"
      ? "Trainer"
      : type === "PHYSIOTHERAPIST"
        ? "Physiotherapist"
        : "Nutrition Consultant");
  const youtubeReferer = (() => {
    try {
      return `${new URL(BASE_URL).origin}/`;
    } catch {
      return undefined;
    }
  })();

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.screen}>
        <ScreenHeader
          title={
            type === "NUTRITION_CONSULTANT"
              ? "Nutrition advisor"
              : type === "TRAINER"
                ? "Personal trainer"
                : "Physiotherapist"
          }
          subtitle="Profile"
          boxedBackButton
          hideAccountButton
        />
        {loading ? (
          <ProviderDetailSkeleton theme={theme} />
        ) : error || !provider ? (
          <View style={styles.state}>
            <Text style={styles.errorText}>
              {error ?? "Provider not found."}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => void refetch()}
              style={styles.retryButton}
            >
              <Text style={styles.retryText}>Retry</Text>
            </Pressable>
          </View>
        ) : (
          <ScrollView
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.hero}>
              <View style={styles.summary}>
                {provider.photoUrl ? (
                  <Image
                    source={{ uri: provider.photoUrl }}
                    style={styles.photo}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={styles.photoPlaceholder}>
                    <Text style={styles.photoInitial}>
                      {provider.name.trim().charAt(0).toLocaleUpperCase() ||
                        "?"}
                    </Text>
                  </View>
                )}
                <View style={styles.providerInfo}>
                  <Text style={styles.name}>{provider.name}</Text>
                  <Text style={styles.specialty}>{specialtyLabel}</Text>
                </View>
              </View>
              <View style={styles.stats}>
                <View style={styles.statCard}>
                  <Text style={styles.statValue}>
                    <Text style={styles.star}>★ </Text>
                    {provider.ratingAvg.toFixed(2)}
                  </Text>
                  <Text style={styles.statLabel}>
                    {provider.ratingCount} REVIEWS
                  </Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statValue}>
                    {provider.experienceYears === null
                      ? "—"
                      : `${provider.experienceYears}+`}
                  </Text>
                  <Text style={styles.statLabel}>YEARS EXP</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={[styles.statValue, styles.highlight]}>
                    {provider.sessionsCompleted}
                  </Text>
                  <Text style={styles.statLabel}>SESSIONS</Text>
                </View>
              </View>
            </View>

            {provider.introVideoUrl ? (
              <View style={styles.introSection}>
                <Text style={styles.introTitle}>Intro video</Text>
                <View style={styles.introFrame}>
                  {introPlaying && youtubeEmbedUrl(provider.introVideoUrl) ? (
                    <WebView
                      source={{
                        uri: youtubeEmbedUrl(provider.introVideoUrl)!,
                        ...(youtubeReferer
                          ? { headers: { Referer: youtubeReferer } }
                          : {}),
                      }}
                      style={styles.introPlayer}
                      allowsFullscreenVideo
                      mediaPlaybackRequiresUserAction
                      javaScriptEnabled
                      domStorageEnabled
                      setSupportMultipleWindows={false}
                    />
                  ) : (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Play provider intro video"
                      onPress={() => setIntroPlaying(true)}
                      style={styles.introPreview}
                    >
                      {youtubeThumbnailUrl(provider.introVideoUrl) ? (
                        <Image
                          source={{
                            uri: youtubeThumbnailUrl(provider.introVideoUrl)!,
                          }}
                          style={StyleSheet.absoluteFill}
                          resizeMode="cover"
                        />
                      ) : null}
                      <View style={styles.introShade} />
                      <View style={styles.playButton}>
                        <Ionicons name="play" size={32} color="#fff" />
                      </View>
                      <Text style={styles.introBadge}>INTRO VIDEO</Text>
                    </Pressable>
                  )}
                </View>
                <View style={styles.videoActions}>
                  <Pressable
                    onPress={() =>
                      router.push({
                        pathname: "/video-player",
                        params: {
                          url: provider.introVideoUrl!,
                          title: `${provider.name} intro video`,
                          providerId: String(provider.id),
                          reportTarget: "INTRO",
                        },
                      })
                    }
                  >
                    <Text style={styles.videoActionText}>Open player</Text>
                  </Pressable>
                  <Pressable onPress={() => setReportIntro(true)}>
                    <Text style={styles.reportText}>Report</Text>
                  </Pressable>
                </View>
              </View>
            ) : null}

            {provider.specializations.length > 0 && (
              <View style={styles.specialtiesSection}>
                <Text style={styles.introTitle}>Specialties</Text>
                <View style={styles.specialtyList}>
                  {provider.specializations.map((item) => (
                    <View key={item} style={styles.specialtyChip}>
                      <Text style={styles.specialtyChipText}>{item}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            <View style={styles.section}>
              <View style={styles.sectionHeading}>
                <View style={styles.sectionAccent} />
                <Text style={styles.sectionTitle}>
                  {type === "TRAINER"
                    ? "TRAINER BIO"
                    : type === "PHYSIOTHERAPIST"
                      ? "PROVIDER BIO"
                      : "NUTRITION CONSULTANT BIO"}
                </Text>
              </View>
              <View style={styles.bioCard}>
                <Text style={styles.biography}>
                  {provider.bio?.trim() || "No biography provided."}
                </Text>
                {provider.certifications.length > 0 && (
                  <View style={styles.detailBlock}>
                    <Text style={styles.detailLabel}>CERTIFICATIONS</Text>
                    <Text style={styles.detailValue}>
                      {provider.certifications.join(" · ")}
                    </Text>
                  </View>
                )}
                {provider.gym && (
                  <View style={styles.detailBlock}>
                    <Text style={styles.detailLabel}>GYM</Text>
                    <Text style={styles.detailValue}>
                      {provider.gym.name}
                      {provider.gym.address ? ` · ${provider.gym.address}` : ""}
                    </Text>
                  </View>
                )}
              </View>
            </View>

            <View style={styles.reviewsSection}>
              <View style={styles.sectionHeading}>
                <View style={styles.sectionAccent} />
                <Text style={styles.sectionTitle}>
                  {type === "TRAINER"
                    ? "ATHLETE REVIEWS"
                    : type === "PHYSIOTHERAPIST"
                      ? "PATIENT REVIEWS"
                      : "CLIENT REVIEWS"}
                </Text>
              </View>
              {reviewsLoading ? (
                <ActivityIndicator color={theme.primary} />
              ) : reviewsError ? (
                <Text style={styles.errorText}>{reviewsError}</Text>
              ) : reviews.length === 0 ? (
                <Text style={styles.emptyText}>No reviews yet.</Text>
              ) : (
                <>
                  <View style={styles.reviewList}>
                    {(showAllReviews ? reviews : reviews.slice(0, 3)).map(
                      (review) => {
                        const reviewer = review.reviewerFirstName || "Member";
                        const initials = reviewer
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((part) => part.charAt(0))
                          .join("")
                          .toLocaleUpperCase();
                        const date = new Date(review.createdAt);
                        const formattedDate = Number.isFinite(date.getTime())
                          ? date.toLocaleDateString()
                          : "";

                        return (
                          <View key={review.id} style={styles.reviewCard}>
                            <View style={styles.reviewHeader}>
                              <View style={styles.reviewer}>
                                <View style={styles.reviewerAvatar}>
                                  <Text style={styles.reviewerInitials}>
                                    {initials}
                                  </Text>
                                </View>
                                <View style={styles.reviewerInfo}>
                                  <Text style={styles.reviewerName}>
                                    {reviewer}
                                  </Text>
                                  <Text style={styles.reviewDate}>
                                    {formattedDate}
                                  </Text>
                                </View>
                              </View>
                              <Text style={styles.reviewStars}>
                                {"★".repeat(
                                  Math.max(0, Math.min(5, review.rating)),
                                )}
                              </Text>
                            </View>
                            <Text style={styles.reviewComment}>
                              {review.comment?.trim() || "No written comment."}
                            </Text>
                          </View>
                        );
                      },
                    )}
                  </View>
                  {reviews.length > 3 && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ expanded: showAllReviews }}
                      onPress={() => setShowAllReviews((current) => !current)}
                      style={styles.allReviewsButton}
                    >
                      <Text style={styles.allReviewsText}>
                        {showAllReviews
                          ? "Show fewer loaded reviews"
                          : `Show all ${reviews.length} loaded reviews`}
                      </Text>
                      <Ionicons
                        name={showAllReviews ? "chevron-up" : "chevron-forward"}
                        size={18}
                        color={theme.primary}
                      />
                    </Pressable>
                  )}
                </>
              )}
            </View>
          </ScrollView>
        )}
      </View>
      <VideoReportSheet
        visible={reportIntro}
        onClose={() => setReportIntro(false)}
        onSelect={(reason) => {
          setReportIntro(false);
          if (!provider) return;
          void providerService
            .reportIntroVideo(provider.id, reason)
            .then(() =>
              Alert.alert("Report sent", "An admin will review this video."),
            )
            .catch((failure) =>
              Alert.alert(
                "Unable to report video",
                failure instanceof Error
                  ? failure.message
                  : "Please try again.",
              ),
            );
        }}
      />
    </SafeAreaView>
  );
}

const createStyles = (theme: ThemePalette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: theme.background },
    screen: {
      flex: 1,
      width: "100%",
      maxWidth: 600,
      alignSelf: "center",
      backgroundColor: theme.background,
    },
    content: { paddingBottom: 38 },
    introSection: { marginHorizontal: 20, marginTop: 18, marginBottom: 8 },
    introTitle: {
      color: theme.muted,
      fontSize: 16,
      fontWeight: "700",
      textTransform: "uppercase",
      marginBottom: 10,
    },
    introFrame: {
      height: 215,
      borderRadius: 16,
      backgroundColor: "#10151d",
      overflow: "hidden",
    },
    introPlayer: { flex: 1, backgroundColor: "#10151d" },
    introPreview: { flex: 1, alignItems: "center", justifyContent: "center" },
    introShade: { ...StyleSheet.absoluteFill, backgroundColor: "#080d1770" },
    playButton: {
      width: 64,
      height: 64,
      borderRadius: 32,
      borderWidth: 2,
      borderColor: "#fff",
      backgroundColor: "#ffffff35",
      alignItems: "center",
      justifyContent: "center",
    },
    introBadge: {
      position: "absolute",
      left: 14,
      top: 13,
      backgroundColor: "#ffffff35",
      color: "#fff",
      borderRadius: 20,
      overflow: "hidden",
      paddingHorizontal: 12,
      paddingVertical: 7,
      fontWeight: "700",
      fontSize: 12,
    },
    videoActions: {
      flexDirection: "row",
      justifyContent: "space-between",
      paddingTop: 10,
    },
    videoActionText: { color: theme.primary, fontWeight: "600" },
    reportText: { color: theme.muted, fontWeight: "600" },
    state: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: 14,
      padding: 24,
    },
    stateText: { color: theme.muted, fontSize: 15 },
    errorText: { color: theme.error, fontSize: 15, textAlign: "center" },
    retryButton: {
      borderRadius: 10,
      backgroundColor: theme.primary,
      paddingHorizontal: 20,
      paddingVertical: 11,
    },
    retryText: { color: "#FFFFFF", fontWeight: "700" },
    hero: {
      paddingHorizontal: 20,
      paddingBottom: 10,
      backgroundColor: theme.background,
    },
    summary: {
      minHeight: 100,
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
    },
    photo: {
      width: 112,
      height: 112,
      borderRadius: 56,
      backgroundColor: theme.border,
    },
    photoPlaceholder: {
      width: 70,
      height: 70,
      borderRadius: 56,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.border,
    },
    photoInitial: {
      color: theme.primary,
      fontSize: 36,
      fontWeight: "700",
    },
    providerInfo: { flex: 1, gap: 4 },
    name: { color: theme.foreground, fontSize: 24, fontWeight: "800" },
    specialty: { color: theme.muted, fontSize: 15, fontWeight: "500" },
    stats: { flexDirection: "row", gap: 10 },
    statCard: {
      flex: 1,
      minHeight: 76,
      alignItems: "center",
      justifyContent: "center",
      padding: 8,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.card,
    },
    statValue: { color: theme.foreground, fontSize: 20, fontWeight: "800" },
    statLabel: {
      marginTop: 4,
      color: theme.muted,
      fontSize: 9,
      fontWeight: "700",
      textAlign: "center",
    },
    star: { color: theme.primary },
    highlight: { color: theme.primary },
    specialtiesSection: { paddingHorizontal: 20, paddingTop: 20 },
    specialtyList: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
    specialtyChip: {
      borderRadius: 20,
      backgroundColor: theme.input,
      paddingHorizontal: 14,
      paddingVertical: 8,
    },
    specialtyChipText: {
      color: theme.primary,
      fontSize: 14,
      fontWeight: "600",
    },
    section: { paddingHorizontal: 20, paddingTop: 24 },
    sectionHeading: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      marginBottom: 14,
    },
    sectionAccent: {
      width: 4,
      height: 18,
      borderRadius: 2,
      backgroundColor: theme.primary,
    },
    sectionTitle: {
      color: theme.foreground,
      fontSize: 14,
      fontWeight: "800",
      letterSpacing: 0.5,
    },
    bioCard: {
      gap: 16,
      padding: 16,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.card,
    },
    biography: { color: theme.foreground, fontSize: 15, lineHeight: 23 },
    detailBlock: { gap: 5 },
    detailLabel: {
      color: theme.muted,
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 0.5,
    },
    detailValue: { color: theme.foreground, fontSize: 14, lineHeight: 20 },
    reviewsSection: { paddingHorizontal: 20, paddingTop: 32 },
    reviewList: { gap: 12 },
    reviewCard: {
      gap: 12,
      padding: 15,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 14,
      backgroundColor: theme.card,
    },
    reviewHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 12,
    },
    reviewer: { flexDirection: "row", alignItems: "center", gap: 10 },
    reviewerAvatar: {
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.input,
    },
    reviewerInitials: { color: theme.primary, fontWeight: "800" },
    reviewerInfo: { gap: 3 },
    reviewerName: { color: theme.foreground, fontSize: 14, fontWeight: "700" },
    reviewDate: { color: theme.muted, fontSize: 12 },
    reviewStars: { color: theme.primary, fontSize: 15 },
    reviewComment: { color: theme.foreground, fontSize: 14, lineHeight: 21 },
    emptyText: { color: theme.muted, paddingVertical: 8 },
    allReviewsButton: {
      alignSelf: "flex-start",
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginTop: 16,
      paddingVertical: 8,
    },
    allReviewsText: { color: theme.primary, fontSize: 14, fontWeight: "700" },
  });
