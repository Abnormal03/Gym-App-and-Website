import { useState } from "react";
import {
  Alert,
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { VideoEmbed } from "../videos/VideoEmbed";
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
import { getUserErrorMessage } from "../../utils/apiError";

const formatReviewDate = (value: string) => {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleDateString() : "";
};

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
  const { width } = useWindowDimensions();
  const webWide = Platform.OS === "web" && width >= 700;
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
  const providerLabel =
    type === "NUTRITION_CONSULTANT"
      ? "Nutrition advisor"
      : type === "TRAINER"
        ? "Trainer"
        : "Physiotherapist";
  const providerListLabel =
    type === "NUTRITION_CONSULTANT"
      ? "Nutrition advisors"
      : type === "TRAINER"
        ? "Trainers"
        : "Physiotherapists";
  const selectionPath =
    type === "NUTRITION_CONSULTANT"
      ? "/booking/customize/nutrition-advisor"
      : type === "TRAINER"
        ? "/booking/customize/trainer-list"
        : "/booking/customize/physiotherapist-list";
  const returnToSelection = () => {
    if (router.canGoBack()) router.back();
    else router.replace(selectionPath as never);
  };
  const youtubeReferer = (() => {
    try {
      return `${new URL(BASE_URL).origin}/`;
    } catch {
      return undefined;
    }
  })();

  if (Platform.OS === "web") {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.screen}>
          <View
            style={[
              styles.webPage,
              {
                paddingHorizontal:
                  width >= 1200 ? 40 : width >= 700 ? "8%" : 20,
              },
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Back to ${providerListLabel.toLowerCase()}`}
              onPress={returnToSelection}
              style={styles.webBreadcrumb}
            >
              <Ionicons name="chevron-back" size={16} color={theme.muted} />
              <Text style={[styles.webBreadcrumbText, { color: theme.muted }]}>
                {providerListLabel}
              </Text>
            </Pressable>

            {loading ? (
              <View accessibilityRole="progressbar" style={styles.webLoading}>
                <View
                  style={[
                    styles.webLoadingVideo,
                    { backgroundColor: theme.skeleton },
                  ]}
                />
                <View
                  style={[
                    styles.webLoadingLine,
                    { backgroundColor: theme.skeleton },
                  ]}
                />
                <View
                  style={[
                    styles.webLoadingLineShort,
                    { backgroundColor: theme.skeleton },
                  ]}
                />
              </View>
            ) : error || !provider ? (
              <View
                style={[
                  styles.webErrorCard,
                  { backgroundColor: theme.card, borderColor: theme.border },
                ]}
              >
                <Text style={[styles.webErrorText, { color: theme.error }]}>
                  {error ?? "Provider not found."}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void refetch()}
                  style={[
                    styles.webRetryButton,
                    { backgroundColor: theme.primary },
                  ]}
                >
                  <Text style={styles.webPrimaryActionText}>Try again</Text>
                </Pressable>
              </View>
            ) : (
              <ScrollView
                contentContainerStyle={styles.webContent}
                showsVerticalScrollIndicator={false}
              >
                <View
                  style={[
                    styles.webColumns,
                    !webWide && styles.webColumnsStack,
                  ]}
                >
                  <View style={styles.webMainColumn}>
                    {provider.introVideoUrl ? (
                      <>
                        <View
                          style={[
                            styles.webIntroFrame,
                            {
                              aspectRatio: webWide ? 2.38 : 16 / 9,
                              backgroundColor: "#10151d",
                            },
                          ]}
                        >
                          {introPlaying &&
                          youtubeEmbedUrl(provider.introVideoUrl) ? (
                            <VideoEmbed
                              uri={youtubeEmbedUrl(provider.introVideoUrl)!}
                              referer={youtubeReferer}
                            />
                          ) : (
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel="Play provider intro video"
                              onPress={() => setIntroPlaying(true)}
                              style={styles.webIntroPreview}
                            >
                              {youtubeThumbnailUrl(provider.introVideoUrl) ? (
                                <Image
                                  source={{
                                    uri: youtubeThumbnailUrl(
                                      provider.introVideoUrl,
                                    )!,
                                  }}
                                  style={StyleSheet.absoluteFill}
                                  resizeMode="cover"
                                />
                              ) : null}
                              <View style={styles.webIntroShade} />
                              <Text style={styles.webIntroBadge}>
                                Intro video
                              </Text>
                              <View style={styles.webPlayButton}>
                                <Ionicons
                                  name="play"
                                  size={22}
                                  color="#FFFFFF"
                                />
                              </View>
                            </Pressable>
                          )}
                        </View>
                        <View style={styles.webVideoActions}>
                          <Pressable
                            accessibilityRole="link"
                            onPress={() =>
                              router.push({
                                pathname: "/video-player",
                                params: {
                                  url: provider.introVideoUrl,
                                  title: `${provider.name} intro video`,
                                  providerId: String(provider.id),
                                  reportTarget: "INTRO",
                                },
                              })
                            }
                          >
                            <Text
                              style={[
                                styles.webVideoActionText,
                                { color: theme.primary },
                              ]}
                            >
                              Open player
                            </Text>
                          </Pressable>
                          <Pressable
                            accessibilityRole="button"
                            onPress={() => setReportIntro(true)}
                          >
                            <Text
                              style={[
                                styles.webVideoActionText,
                                { color: theme.muted },
                              ]}
                            >
                              Report
                            </Text>
                          </Pressable>
                        </View>
                      </>
                    ) : null}

                    <View style={styles.webIdentity}>
                      {provider.photoUrl ? (
                        <Image
                          source={{ uri: provider.photoUrl }}
                          style={styles.webAvatar}
                          resizeMode="cover"
                        />
                      ) : (
                        <View
                          style={[
                            styles.webAvatar,
                            styles.webAvatarPlaceholder,
                            { backgroundColor: theme.soft },
                          ]}
                        >
                          <Text
                            style={[
                              styles.webAvatarInitial,
                              { color: theme.primary },
                            ]}
                          >
                            {provider.name
                              .trim()
                              .charAt(0)
                              .toLocaleUpperCase() || "?"}
                          </Text>
                        </View>
                      )}
                      <View style={styles.webIdentityCopy}>
                        <View style={styles.webNameRow}>
                          <Text
                            style={[
                              styles.webName,
                              { color: theme.foreground },
                            ]}
                          >
                            {provider.name}
                          </Text>
                          <Ionicons
                            name="checkmark-circle"
                            size={17}
                            color={theme.primary}
                            accessibilityLabel="Verified provider"
                          />
                        </View>
                        <Text style={[styles.webRole, { color: theme.muted }]}>
                          {type === "NUTRITION_CONSULTANT"
                            ? provider.certifications[0] || providerLabel
                            : providerLabel}
                        </Text>
                      </View>
                    </View>

                    {provider.specializations.length > 0 ? (
                      <View style={styles.webSection}>
                        <Text
                          style={[
                            styles.webSectionTitle,
                            { color: theme.foreground },
                          ]}
                        >
                          Specialties
                        </Text>
                        <View style={styles.webChips}>
                          {provider.specializations.map((item) => (
                            <View
                              key={item}
                              style={[
                                styles.webChip,
                                { backgroundColor: theme.soft },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.webChipText,
                                  { color: theme.primary },
                                ]}
                              >
                                {item}
                              </Text>
                            </View>
                          ))}
                        </View>
                      </View>
                    ) : null}

                    <View style={styles.webSection}>
                      <Text
                        style={[
                          styles.webSectionTitle,
                          { color: theme.foreground },
                        ]}
                      >
                        About
                      </Text>
                      <View
                        style={[
                          styles.webInfoCard,
                          {
                            backgroundColor: theme.card,
                            borderColor: theme.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.webBodyText,
                            { color: theme.foreground },
                          ]}
                        >
                          {provider.bio?.trim() || "No biography provided."}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.webSection}>
                      <Text
                        style={[
                          styles.webSectionTitle,
                          { color: theme.foreground },
                        ]}
                      >
                        Certifications
                      </Text>
                      <View
                        style={[
                          styles.webInfoCard,
                          {
                            backgroundColor: theme.card,
                            borderColor: theme.border,
                          },
                        ]}
                      >
                        {provider.certifications.length > 0 ? (
                          provider.certifications.map((certification) => (
                            <View
                              key={certification}
                              style={styles.webCertification}
                            >
                              <Ionicons
                                name="checkmark-circle-outline"
                                size={17}
                                color={theme.primary}
                              />
                              <Text
                                style={[
                                  styles.webBodyText,
                                  { color: theme.foreground },
                                ]}
                              >
                                {certification}
                              </Text>
                            </View>
                          ))
                        ) : (
                          <Text
                            style={[styles.webBodyText, { color: theme.muted }]}
                          >
                            No certifications listed.
                          </Text>
                        )}
                      </View>
                    </View>

                    <View style={[styles.webSection, styles.webReviewsSection]}>
                      <Text
                        style={[
                          styles.webSectionTitle,
                          { color: theme.foreground },
                        ]}
                      >
                        Client reviews
                      </Text>
                      <View
                        style={[
                          styles.webInfoCard,
                          {
                            backgroundColor: theme.card,
                            borderColor: theme.border,
                          },
                        ]}
                      >
                        {reviewsLoading ? (
                          <Text
                            style={[styles.webBodyText, { color: theme.muted }]}
                          >
                            Loading reviews…
                          </Text>
                        ) : reviewsError ? (
                          <Text
                            accessibilityRole="alert"
                            style={[styles.webBodyText, { color: theme.error }]}
                          >
                            {reviewsError}
                          </Text>
                        ) : reviews.length === 0 ? (
                          <Text
                            style={[
                              styles.webNoReviews,
                              { color: theme.muted },
                            ]}
                          >
                            No reviews yet.
                          </Text>
                        ) : (
                          <View style={styles.webReviewList}>
                            {(showAllReviews
                              ? reviews
                              : reviews.slice(0, 3)
                            ).map((review) => (
                              <View
                                key={review.id}
                                style={[
                                  styles.webReview,
                                  { borderBottomColor: theme.border },
                                ]}
                              >
                                <View style={styles.webReviewHeading}>
                                  <View>
                                    <Text
                                      style={[
                                        styles.webReviewer,
                                        { color: theme.foreground },
                                      ]}
                                    >
                                      {review.reviewerFirstName || "Member"}
                                    </Text>
                                    <Text
                                      style={[
                                        styles.webReviewDate,
                                        { color: theme.muted },
                                      ]}
                                    >
                                      {formatReviewDate(review.createdAt)}
                                    </Text>
                                  </View>
                                  <Text
                                    style={[
                                      styles.webReviewStars,
                                      { color: theme.primary },
                                    ]}
                                  >
                                    {"★".repeat(
                                      Math.max(0, Math.min(5, review.rating)),
                                    )}
                                  </Text>
                                </View>
                                <Text
                                  style={[
                                    styles.webBodyText,
                                    { color: theme.foreground },
                                  ]}
                                >
                                  {review.comment?.trim() ||
                                    "No written comment."}
                                </Text>
                              </View>
                            ))}
                            {reviews.length > 3 ? (
                              <Pressable
                                accessibilityRole="button"
                                accessibilityState={{
                                  expanded: showAllReviews,
                                }}
                                onPress={() =>
                                  setShowAllReviews((current) => !current)
                                }
                                style={styles.webShowReviews}
                              >
                                <Text
                                  style={[
                                    styles.webShowReviewsText,
                                    { color: theme.primary },
                                  ]}
                                >
                                  {showAllReviews
                                    ? "Show fewer reviews"
                                    : `Show all ${reviews.length} reviews`}
                                </Text>
                              </Pressable>
                            ) : null}
                          </View>
                        )}
                      </View>
                    </View>
                  </View>

                  <View
                    style={[
                      styles.webActionCard,
                      {
                        width: webWide ? (width >= 1200 ? 300 : "30%") : "100%",
                        minWidth: webWide ? 175 : undefined,
                        backgroundColor: theme.card,
                        borderColor: theme.border,
                      },
                    ]}
                  >
                    <View style={styles.webStats}>
                      <View
                        style={[
                          styles.webStatCard,
                          { borderColor: theme.border },
                        ]}
                      >
                        <Text
                          style={[
                            styles.webStatValue,
                            { color: theme.foreground },
                          ]}
                        >
                          {Number(provider.ratingAvg || 0).toFixed(2)}
                        </Text>
                        <Text
                          style={[styles.webStatLabel, { color: theme.muted }]}
                        >
                          Reviews
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.webStatCard,
                          { borderColor: theme.border },
                        ]}
                      >
                        <Text
                          style={[
                            styles.webStatValue,
                            { color: theme.foreground },
                          ]}
                        >
                          {provider.experienceYears === null
                            ? "—"
                            : `${provider.experienceYears}+`}
                        </Text>
                        <Text
                          style={[styles.webStatLabel, { color: theme.muted }]}
                        >
                          Years experience
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.webStatCard,
                          { borderColor: theme.border },
                        ]}
                      >
                        <Text
                          style={[
                            styles.webStatValue,
                            { color: theme.foreground },
                          ]}
                        >
                          {provider.sessionsCompleted}
                        </Text>
                        <Text
                          style={[styles.webStatLabel, { color: theme.muted }]}
                        >
                          Sessions
                        </Text>
                      </View>
                    </View>
                    <Text style={[styles.webPriceNote, { color: theme.muted }]}>
                      {type === "NUTRITION_CONSULTANT"
                        ? "Price is set when you check out."
                        : "Package prices are shown when you book."}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      onPress={returnToSelection}
                      style={[
                        styles.webPrimaryAction,
                        { backgroundColor: theme.primary },
                      ]}
                    >
                      <Text style={styles.webPrimaryActionText}>
                        {type === "NUTRITION_CONSULTANT"
                          ? "Add advisor"
                          : `Choose ${providerLabel.toLowerCase()}`}
                      </Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="link"
                      onPress={() =>
                        router.push("/(drawer)/(tabs)/chats" as never)
                      }
                      style={[
                        styles.webMessageAction,
                        { borderColor: theme.border },
                      ]}
                    >
                      <Ionicons
                        name="chatbubble-outline"
                        size={15}
                        color={theme.foreground}
                      />
                      <Text
                        style={[
                          styles.webMessageText,
                          { color: theme.foreground },
                        ]}
                      >
                        Message
                      </Text>
                    </Pressable>
                  </View>
                </View>
              </ScrollView>
            )}
          </View>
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
                  getUserErrorMessage(
                    failure,
                    "The video could not be reported. Please try again.",
                  ),
                ),
              );
          }}
        />
      </SafeAreaView>
    );
  }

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
                    <VideoEmbed
                      uri={youtubeEmbedUrl(provider.introVideoUrl)!}
                      referer={youtubeReferer}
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
                getUserErrorMessage(
                  failure,
                  "The video could not be reported. Please try again.",
                ),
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
      maxWidth: 1960,
      alignSelf: "center",
      backgroundColor: theme.background,
    },
    webPage: {
      flex: 1,
      width: "100%",
      maxWidth: 1400,
      alignSelf: "center",
      paddingTop: 8,
    },
    webBreadcrumb: {
      minHeight: 34,
      flexDirection: "row",
      alignItems: "center",
      alignSelf: "flex-start",
      gap: 4,
      marginBottom: 4,
    },
    webBreadcrumbText: { fontSize: 13, fontWeight: "500" },
    webColumns: { flexDirection: "row", alignItems: "flex-start", gap: 28 },
    webColumnsStack: { flexDirection: "column" },
    webMainColumn: { flex: 1, minWidth: 0 },
    webLoading: { gap: 12, paddingTop: 8 },
    webLoadingVideo: { width: "100%", aspectRatio: 2.38, borderRadius: 12 },
    webLoadingLine: { width: 220, height: 18, borderRadius: 9, marginTop: 4 },
    webLoadingLineShort: { width: 150, height: 12, borderRadius: 6 },
    webErrorCard: {
      alignItems: "center",
      gap: 14,
      padding: 24,
      borderWidth: 1,
      borderRadius: 14,
      marginTop: 12,
    },
    webErrorText: { fontSize: 14, textAlign: "center" },
    webRetryButton: {
      paddingHorizontal: 18,
      paddingVertical: 9,
      borderRadius: 8,
    },
    webContent: {
      width: "100%",
      maxWidth: 1400,
      alignSelf: "center",
      paddingBottom: 36,
    },
    webIntroFrame: {
      width: "100%",
      overflow: "hidden",
      borderRadius: 12,
    },
    webIntroPreview: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    webIntroShade: { ...StyleSheet.absoluteFill, backgroundColor: "#080d1740" },
    webIntroBadge: {
      position: "absolute",
      left: 10,
      top: 9,
      color: "#FFFFFF",
      backgroundColor: "#2854E8",
      borderRadius: 10,
      overflow: "hidden",
      paddingHorizontal: 8,
      paddingVertical: 3,
      fontSize: 10,
      fontWeight: "700",
      textTransform: "capitalize",
    },
    webPlayButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: "#FFFFFF",
      backgroundColor: "#11182755",
      alignItems: "center",
      justifyContent: "center",
    },
    webVideoActions: {
      flexDirection: "row",
      justifyContent: "space-between",
      paddingTop: 7,
      paddingBottom: 3,
    },
    webVideoActionText: { fontSize: 12, fontWeight: "600" },
    webIdentity: {
      minHeight: 54,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      marginTop: 10,
    },
    webAvatar: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: theme.border,
    },
    webAvatarPlaceholder: { alignItems: "center", justifyContent: "center" },
    webAvatarInitial: { fontSize: 17, fontWeight: "700" },
    webIdentityCopy: { flex: 1, minWidth: 0, gap: 1 },
    webNameRow: { flexDirection: "row", alignItems: "center", gap: 5 },
    webName: { fontSize: 20, fontWeight: "700" },
    webRole: { fontSize: 12 },
    webSection: { marginTop: 14 },
    webSectionTitle: { fontSize: 14, fontWeight: "700", marginBottom: 7 },
    webChips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
    webChip: { borderRadius: 14, paddingHorizontal: 9, paddingVertical: 4 },
    webChipText: { fontSize: 10, fontWeight: "600" },
    webInfoCard: {
      minHeight: 38,
      justifyContent: "center",
      paddingHorizontal: 11,
      paddingVertical: 9,
      borderRadius: 10,
      borderWidth: 1,
    },
    webBodyText: { fontSize: 12, lineHeight: 18 },
    webPhotoGrid: { flexDirection: "row", gap: 7 },
    webPhotoPlaceholder: {
      flex: 1,
      height: 66,
      alignItems: "center",
      justifyContent: "center",
      gap: 3,
      borderRadius: 9,
    },
    webPhotoLabel: { fontSize: 8 },
    webCertification: {
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
      minHeight: 20,
    },
    webReviewsSection: { marginBottom: 20 },
    webNoReviews: {
      minHeight: 32,
      textAlign: "center",
      textAlignVertical: "center",
      fontSize: 10,
    },
    webReviewList: { gap: 10 },
    webReview: { gap: 7, paddingBottom: 10, borderBottomWidth: 1 },
    webReviewHeading: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    webReviewer: { fontSize: 12, fontWeight: "700" },
    webReviewDate: { fontSize: 10 },
    webReviewStars: { fontSize: 12 },
    webShowReviews: { alignSelf: "flex-start", paddingVertical: 5 },
    webShowReviewsText: { fontSize: 12, fontWeight: "600" },
    webActionCard: {
      padding: 12,
      borderRadius: 13,
      borderWidth: 1,
      marginTop: 0,
    },
    webStats: { flexDirection: "row", gap: 5 },
    webStatCard: {
      flex: 1,
      minWidth: 0,
      minHeight: 54,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderRadius: 9,
      paddingHorizontal: 3,
      paddingVertical: 5,
    },
    webStatValue: { fontSize: 13, fontWeight: "700" },
    webStatLabel: {
      marginTop: 2,
      textAlign: "center",
      fontSize: 7,
      lineHeight: 9,
    },
    webPriceNote: { fontSize: 9, marginTop: 10, marginBottom: 7 },
    webPrimaryAction: {
      minHeight: 34,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 7,
      paddingHorizontal: 8,
    },
    webPrimaryActionText: { color: "#FFFFFF", fontSize: 11, fontWeight: "600" },
    webMessageAction: {
      minHeight: 31,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      borderWidth: 1,
      borderRadius: 7,
      marginTop: 6,
    },
    webMessageText: { fontSize: 10, fontWeight: "500" },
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
