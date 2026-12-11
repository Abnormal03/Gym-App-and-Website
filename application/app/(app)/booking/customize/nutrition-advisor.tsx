import { useEffect, useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { Button } from "../../../../src/components/common/Button";
import { ScreenHeader } from "../../../../src/components/common/ScreenHeader";
import { useTheme } from "../../../../src/hooks/useTheme";
import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useBookingStore } from "../../../../src/store/booking.store";
import { useProviders } from "../../../../src/hooks/useProviders";
import { SkeletonCards } from "../../../../src/components/gym/SkeletonLoading";
import {
  BookingCustomizeLayout,
  BookingSessionSummary,
  formatBookingCheckIn,
  formatBookingDuration,
  formatBookingPrice,
} from "../../../../src/components/booking/BookingCustomizeLayout";
import { bookingTypography } from "../../../../src/components/booking/bookingTypography";
import { getUserErrorMessage } from "../../../../src/utils/apiError";

export default function NutritionAdvisorPage() {
  const { theme, mode } = useTheme();
  const { width } = useWindowDimensions();
  const desktop = Platform.OS === "web" && width >= 960;
  const gymName = useBookingStore((state) => state.gymName);
  const gymId = useBookingStore((state) => state.gymId);
  const packageName = useBookingStore((state) => state.packageName);
  const packagePrice = useBookingStore((state) => state.packagePrice);
  const slotStart = useBookingStore((state) => state.slotStart);
  const durationHours = useBookingStore((state) => state.durationHours);
  const bookingType = useBookingStore((state) => state.bookingType);
  const headcount = useBookingStore((state) => state.headcount);
  const supportChoice = useBookingStore((state) => state.supportChoice);
  const { providers, loading, error, refetch } = useProviders(
    gymId ?? undefined,
    "NUTRITION_CONSULTANT",
  );
  const [selectedId, setSelectedId] = useState<number>();
  const [sort, setSort] = useState("Highest rated");
  const [randomSelected, setRandomSelected] = useState(false);
  const advisors = providers.map((provider) => ({
    ...provider,
    rating: provider.rating ?? provider.ratingAvg ?? 0,
    profilePhotoUrl: provider.profilePhotoUrl ?? provider.photoUrl ?? null,
    specialization:
      provider.specialization ?? provider.specializations?.join(", ") ?? null,
  }));
  const advisor =
    randomSelected
      ? undefined
      : advisors.find((item) => item.id === selectedId) ?? advisors[0];
  const advisorSessionPrice =
    advisor?.sessionPrice == null ? null : Number(advisor.sessionPrice);
  const validAdvisorSessionPrice =
    advisorSessionPrice != null && Number.isFinite(advisorSessionPrice)
      ? advisorSessionPrice
      : null;
  const sortedAdvisors = [...advisors].sort((a, b) => {
    if (sort === "Most experienced")
      return (b.experienceYears ?? 0) - (a.experienceYears ?? 0);
    if (sort === "Specialty")
      return (a.specialization ?? "").localeCompare(b.specialization ?? "");
    return b.rating - a.rating;
  });
  const saveNutritionChoice = useBookingStore(
    (state) => state.saveNutritionChoice,
  );
  const nutritionSkipped = useBookingStore((state) => state.nutritionSkipped);
  const clearNutritionChoice = useBookingStore(
    (state) => state.clearNutritionChoice,
  );

  const router = useRouter();
  useEffect(() => {
    if (!randomSelected && selectedId === undefined && advisors.length > 0)
      setSelectedId(advisors[0].id);
  }, [selectedId, advisors, randomSelected]);

  const handleFinalize = async () => {
    if (randomSelected) {
      try {
        await clearNutritionChoice();
        router.push("/booking/new");
      } catch (error) {
        Alert.alert(
          "Unable to save nutrition choice",
          getUserErrorMessage(error, "Your nutrition choice could not be saved. Please try again."),
        );
      }
      return;
    }
    if (!advisor) return;
    try {
      await saveNutritionChoice({
        id: advisor.id,
        name: advisor.name,
        price: Number(advisor.sessionPrice ?? 0),
      });
      router.push("/booking/new");
    } catch (error) {
      Alert.alert(
        "Unable to save nutrition choice",
        getUserErrorMessage(error, "Your nutrition choice could not be saved. Please try again."),
      );
    }
  };

  const handleSkip = async () => {
    try {
      await clearNutritionChoice();
      router.push("/booking/new");
    } catch (error) {
      Alert.alert(
        "Unable to remove nutrition choice",
        getUserErrorMessage(error, "Your nutrition choice could not be removed. Please try again."),
      );
    }
  };

  const continueWithoutAdvisor = (
    <Pressable accessibilityRole="button" onPress={handleSkip}>
      <Text
        style={[
          styles.skip,
          desktop && styles.skipDesktop,
          { color: theme.foreground },
        ]}
      >
        Continue without an advisor
      </Text>
    </Pressable>
  );
  const advisorButton = (
    <Button
      mode={mode}
      title={randomSelected ? "Match me with an advisor" : "Add advisor"}
      onPress={handleFinalize}
      disabled={(!advisor && !randomSelected) || loading}
      textStyle={desktop ? bookingTypography.button : { fontSize: 20, fontWeight: "500" }}
      style={[
        styles.finalize,
        desktop && styles.finalizeDesktop,
      ]}
    />
  );
  const estimatedTotal =
    packagePrice == null
      ? null
      : packagePrice +
        (supportChoice?.price ?? 0) +
        (validAdvisorSessionPrice ?? 0);

  return (
    <BookingCustomizeLayout
      desktop={desktop}
      header={
        <ScreenHeader
          title="Customize session"
          subtitle={gymName ?? "Selected gym"}
          hideAccountButton
          boxedBackButton
        />
      }
      sidebar={
        <>
          {advisor ? (
            <View
              style={[
                styles.previewCard,
                { backgroundColor: theme.card, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.previewLabel, { color: theme.muted }]}>
                PREVIEW
              </Text>
              <View style={styles.previewIdentity}>
                <View
                  style={[
                    styles.avatar,
                    { backgroundColor: mode === "dark" ? "#263553" : "#E8EEFF" },
                  ]}
                >
                  <Text style={[styles.avatarText, { color: theme.primary }]}>
                    {advisor.name.charAt(0)}
                  </Text>
                </View>
                <View style={styles.previewCopy}>
                  <Text
                    numberOfLines={1}
                    style={[styles.advisorName, { color: theme.foreground }]}
                  >
                    {advisor.name}
                  </Text>
                  <Text
                    numberOfLines={2}
                    style={[styles.previewSpecialty, { color: theme.muted }]}
                  >
                    {advisor.specialization ?? "Nutrition consultant"}
                  </Text>
                </View>
              </View>
              <View style={styles.previewStats}>
                {[
                  {
                    value: advisor.rating.toFixed(2),
                    label: `${advisor.ratingCount} Reviews`,
                  },
                  {
                    value:
                      advisor.experienceYears == null
                        ? "—"
                        : `${advisor.experienceYears}+`,
                    label: "Years",
                  },
                  {
                    value: String(advisor.sessionsCompleted),
                    label: "Sessions",
                  },
                ].map((stat) => (
                  <View
                    key={stat.label}
                    style={[
                      styles.previewStat,
                      { borderColor: theme.border },
                    ]}
                  >
                    <Text
                      style={[styles.previewStatValue, { color: theme.foreground }]}
                    >
                      {stat.value}
                    </Text>
                    <Text style={[styles.previewStatLabel, { color: theme.muted }]}>
                      {stat.label}
                    </Text>
                  </View>
                ))}
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push(`/nutrition-consultant/${advisor.id}`)}
                style={styles.previewLink}
              >
                <Text style={[styles.previewLinkText, { color: theme.primary }]}>
                  View full profile
                </Text>
                <MaterialIcons
                  name="chevron-right"
                  size={16}
                  color={theme.primary}
                />
              </Pressable>
            </View>
          ) : null}
          <BookingSessionSummary
            gymName={gymName}
            rows={[
              { label: "Package", value: packageName ?? "—" },
              { label: "Check-in", value: formatBookingCheckIn(slotStart) },
              { label: "Duration", value: formatBookingDuration(durationHours) },
              {
                label: "Booking type",
                value:
                  bookingType === "GROUP"
                    ? `Group · ${headcount} people`
                    : "Individual",
              },
              { label: "Support", value: supportChoice?.name ?? "None" },
              {
                label: "Advisor price",
                value: advisor
                  ? formatBookingPrice(validAdvisorSessionPrice)
                  : "Set at checkout",
              },
            ]}
            total={formatBookingPrice(estimatedTotal)}
            action={advisorButton}
            secondaryAction={continueWithoutAdvisor}
          />
        </>
      }
      nativeFooter={
        <View
          style={[
            styles.bottom,
            {
              backgroundColor: theme.background,
              borderTopColor: theme.border,
            },
          ]}
        >
          {advisorButton}
          {continueWithoutAdvisor}
        </View>
      }
    >
      <View style={[styles.intro, desktop && styles.introDesktop]}>
        <Text
          style={[
            styles.title,
            desktop && styles.titleDesktop,
            { color: theme.foreground },
          ]}
        >
          Nutrition advisor
        </Text>
        <Text
          style={[
            styles.description,
            desktop && styles.descriptionDesktop,
            { color: theme.muted },
          ]}
        >
          Pick an advisor, or let us match you.
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[
          styles.filters,
          desktop && styles.filtersDesktop,
        ]}
      >
        {["Highest rated", "Most experienced", "Specialty"].map((item) => {
          const active = sort === item;
          return (
            <Pressable
              key={item}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              onPress={() => setSort(item)}
              style={[
                styles.filter,
                {
                  backgroundColor: active ? theme.primary : theme.card,
                  borderColor: active ? theme.primary : theme.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.filterText,
                  desktop && styles.filterTextDesktop,
                  { color: active ? "#FFFFFF" : theme.foreground },
                ]}
              >
                {item}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {loading ? (
        <SkeletonCards theme={theme} rows={3} variant="provider" />
      ) : error ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => void refetch()}
          style={styles.emptyState}
        >
          <Text style={{ color: theme.error }}>{error}</Text>
          <Text style={{ color: theme.primary, marginTop: 8 }}>
            Tap to retry
          </Text>
        </Pressable>
      ) : advisors.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={{ color: theme.muted }}>
            No nutrition consultants are available at this gym.
          </Text>
        </View>
      ) : (
        <View style={[styles.advisorList, desktop && styles.advisorListDesktop]}>
          <Pressable
            accessibilityRole="radio"
            accessibilityLabel="Random match. We assign the best available advisor for your time slot."
            accessibilityState={{ selected: randomSelected }}
            onPress={() => {
              setRandomSelected(true);
              setSelectedId(undefined);
            }}
            style={[
              styles.randomCard,
              desktop && styles.randomCardDesktop,
              {
                backgroundColor: theme.card,
                borderColor: randomSelected ? theme.primary : theme.muted,
              },
              !randomSelected && styles.randomCardUnselected,
            ]}
          >
            <View
              style={[
                styles.randomIcon,
                desktop && styles.randomIconDesktop,
                { backgroundColor: mode === "dark" ? "#263553" : "#E8EEFF" },
              ]}
            >
              <MaterialIcons
                name="shuffle"
                size={24}
                color={theme.primary}
              />
            </View>
            <View style={styles.advisorCopy}>
              <Text style={[styles.advisorName, { color: theme.foreground }]}>
                Random match
              </Text>
              <Text
                style={[
                  styles.planSubtitle,
                  desktop && styles.planSubtitleDesktop,
                  { color: theme.muted },
                ]}
              >
                We assign the best available advisor for your time slot.
              </Text>
            </View>
            <SelectionMark selected={randomSelected} theme={theme} />
          </Pressable>
          {sortedAdvisors.map((item) => {
            const selected = item.id === advisor?.id;
            return (
              <View
                key={item.id}
                style={[
                  styles.advisorCard,
                  desktop && styles.advisorCardDesktop,
                  {
                    backgroundColor: theme.card,
                    borderWidth: selected ? 1.5 : 1,
                    borderColor: selected ? theme.primary : theme.border,
                  },
                ]}
              >
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  onPress={() => {
                    setRandomSelected(false);
                    setSelectedId(item.id);
                  }}
                  style={styles.avatarButton}
                >
                  <View
                    style={[
                      styles.avatar,
                      { backgroundColor: mode === "dark" ? "#263553" : "#E8EEFF" },
                    ]}
                  >
                    <Text style={[styles.avatarText, { color: theme.primary }]}>
                      {item.name.charAt(0)}
                    </Text>
                  </View>
                </Pressable>
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  onPress={() => {
                    setRandomSelected(false);
                    setSelectedId(item.id);
                  }}
                  style={styles.advisorCopy}
                >
                  <Text
                    style={[styles.advisorName, { color: theme.foreground }]}
                  >
                    {item.name}
                    {item.verificationStatus === "VERIFIED" ? "  ◆" : ""}
                  </Text>
                  <Text
                    style={[
                      styles.planSubtitle,
                      desktop && styles.planSubtitleDesktop,
                      { color: theme.muted },
                    ]}
                  >
                    {item.specialization ?? "Nutrition consultant"}
                  </Text>
                  <Text
                    style={[
                      styles.planSubtitle,
                      desktop && styles.planSubtitleDesktop,
                      { color: theme.muted },
                    ]}
                  >
                    ☆ {item.rating.toFixed(2)} ·{" "}
                    {item.experienceYears === null
                      ? "Experience not listed"
                      : `${item.experienceYears} yrs experience`}
                  </Text>
                </Pressable>
                <View style={styles.advisorActions}>
                  <SelectionMark selected={selected} theme={theme} />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`View ${item.name}'s profile`}
                    hitSlop={8}
                    onPress={() =>
                      router.push(`/nutrition-consultant/${item.id}`)
                    }
                    style={[
                      styles.profileButton,
                      desktop && styles.profileButtonDesktop,
                    ]}
                  >
                    {desktop ? (
                      <Text
                        style={[
                          styles.profileButtonText,
                          { color: theme.primary },
                        ]}
                      >
                        VIEW PROFILE
                      </Text>
                    ) : null}
                    <MaterialIcons
                      name="chevron-right"
                      size={18}
                      color={theme.primary}
                    />
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </BookingCustomizeLayout>
  );
}

function SelectionMark({ selected, theme }: { selected: boolean; theme: any }) {
  return (
    <View
      style={[
        styles.radio,
        {
          backgroundColor: selected ? theme.primary : "transparent",
          borderColor: selected ? theme.primary : theme.border,
        },
      ]}
    >
      {selected ? <MaterialIcons name="check" size={16} color="#FFFFFF" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  intro: { marginHorizontal: 20, marginTop: 20, marginBottom: 8 },
  introDesktop: { marginHorizontal: 0, marginTop: 16, marginBottom: 4 },
  title: {
    marginHorizontal: 39,
    marginTop: 23,
    fontSize: 25,
    fontWeight: "700",
  },
  titleDesktop: {
    marginHorizontal: 0,
    marginTop: 0,
    ...bookingTypography.pageTitle,
  },
  description: { fontSize: 15, lineHeight: 21 },
  descriptionDesktop: { ...bookingTypography.body },
  filters: { paddingHorizontal: 20, gap: 8, paddingVertical: 14 },
  filtersDesktop: { paddingHorizontal: 0, paddingVertical: 12 },
  filter: {
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 9,
    minHeight: 38,
    justifyContent: "center",
  },
  filterText: { fontSize: 13, fontWeight: "500" },
  filterTextDesktop: { ...bookingTypography.secondary, fontWeight: "500" },
  advisorList: { gap: 12, marginHorizontal: 20, marginTop: 16 },
  advisorListDesktop: { marginHorizontal: 0, marginTop: 0, gap: 10 },
  emptyState: { marginHorizontal: 39, marginTop: 24, padding: 16 },
  advisorCard: {
    minHeight: 100,
    borderRadius: 18,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  advisorCardDesktop: {
    minHeight: 86,
    borderRadius: 14,
    padding: 12,
    gap: 10,
  },
  randomCard: {
    minHeight: 90,
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  randomCardDesktop: {
    minHeight: 66,
    borderRadius: 14,
    padding: 12,
    gap: 12,
  },
  randomCardUnselected: { borderStyle: "dashed" },
  randomIcon: {
    width: 56,
    height: 56,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  randomIconDesktop: { width: 40, height: 40, borderRadius: 10 },
  avatarButton: { alignItems: "center", justifyContent: "center" },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 22, fontWeight: "600" },
  advisorCopy: { flex: 1, gap: 4 },
  advisorActions: { alignItems: "center", justifyContent: "center", gap: 2 },
  profileButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  profileButtonDesktop: {
    width: "auto",
    minHeight: 24,
    borderRadius: 0,
    flexDirection: "row",
    gap: 2,
  },
  profileButtonText: { ...bookingTypography.caption, fontWeight: "700", letterSpacing: 0.4 },
  advisorName: { fontSize: 16, fontWeight: "700" },
  planSubtitle: { fontSize: 14 },
  planSubtitleDesktop: { ...bookingTypography.secondary },
  previewCard: { borderWidth: 1, borderRadius: 14, padding: 14 },
  previewLabel: { ...bookingTypography.label, letterSpacing: 0.7 },
  previewIdentity: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 8,
  },
  previewCopy: { flex: 1, minWidth: 0, gap: 3 },
  previewSpecialty: { ...bookingTypography.secondary },
  previewStats: { flexDirection: "row", gap: 6, marginTop: 10 },
  previewStat: {
    flex: 1,
    minWidth: 0,
    minHeight: 40,
    borderWidth: 1,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 4,
  },
  previewStatValue: { ...bookingTypography.caption, fontWeight: "700" },
  previewStatLabel: { ...bookingTypography.caption, marginTop: 2 },
  previewLink: {
    minHeight: 28,
    flexDirection: "row",
    alignItems: "center",
    marginTop: 5,
  },
  previewLinkText: { fontSize: 11, fontWeight: "600" },
  radio: {
    width: 25,
    height: 25,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  price: { fontSize: 14, fontWeight: "800" },
  bottom: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 24,
    borderTopWidth: 1,
  },
  finalize: { minHeight: 64, borderRadius: 18 },
  finalizeDesktop: { minHeight: 38, borderRadius: 9 },
  skip: { textAlign: "center", marginTop: 16, fontSize: 15 },
  skipDesktop: { marginTop: 10, ...bookingTypography.caption },
});
