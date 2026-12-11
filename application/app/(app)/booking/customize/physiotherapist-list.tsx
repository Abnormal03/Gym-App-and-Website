import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useRouter } from "expo-router";
import { Button } from "../../../../src/components/common/Button";
import { ScreenHeader } from "../../../../src/components/common/ScreenHeader";
import { useTheme } from "../../../../src/hooks/useTheme";
import { MaterialIcons } from "@expo/vector-icons";
import { useProviders } from "../../../../src/hooks/useProviders";
import { providerService } from "../../../../src/services/provider.service";
import type { ProviderPackage } from "../../../../src/types/gym.types";
import { useBookingStore } from "../../../../src/store/booking.store";
import { buildProviderWindowEnd } from "../../../../src/utils/timeSlots";
import { SkeletonCards } from "../../../../src/components/gym/SkeletonLoading";
import {
  BookingProviderAlternatives,
  BookingCustomizeLayout,
  BookingSessionSummary,
  formatBookingPrice,
} from "../../../../src/components/booking/BookingCustomizeLayout";
import { bookingTypography } from "../../../../src/components/booking/bookingTypography";
import { getUserErrorMessage } from "../../../../src/utils/apiError";

export default function PhysiotherapistList() {
  const { theme, mode } = useTheme();
  const { width } = useWindowDimensions();
  const desktop = Platform.OS === "web" && width >= 960;
  const router = useRouter();
  const gymName = useBookingStore((state) => state.gymName);
  const packageName = useBookingStore((state) => state.packageName);
  const packagePrice = useBookingStore((state) => state.packagePrice);
  const slotStart = useBookingStore((state) => state.slotStart);
  const durationHours = useBookingStore((state) => state.durationHours);
  const saveSupportChoice = useBookingStore((state) => state.saveSupportChoice);
  const clearSupportChoice = useBookingStore((state) => state.clearSupportChoice);
  const gymId = useBookingStore((state) => state.gymId);
  const providerWindowEnd =
    slotStart && durationHours
      ? buildProviderWindowEnd(slotStart, durationHours)
      : undefined;
  const {
    providers: apiProviders,
    loading,
    error,
  } = useProviders(
    gymId ?? undefined,
    "PHYSIOTHERAPIST",
    slotStart ?? undefined,
    providerWindowEnd,
  );
  const physiotherapists = apiProviders.map((provider) => ({
    ...provider,
    rating: provider.rating ?? provider.ratingAvg ?? 0,
    profilePhotoUrl: provider.profilePhotoUrl ?? provider.photoUrl ?? null,
    specialization:
      provider.specialization ?? provider.specializations?.join(", ") ?? null,
  }));
  const [selectedId, setSelectedId] = useState<number>();
  const [providerPackages, setProviderPackages] = useState<ProviderPackage[]>(
    [],
  );
  const [loadingPackages, setLoadingPackages] = useState(false);
  const [packageError, setPackageError] = useState<string | null>(null);
  const [selectedPackageId, setSelectedPackageId] = useState<number>();
  const [sort, setSort] = useState("Highest Rated");
  const [randomSelected, setRandomSelected] = useState(false);

  const latestPackageRequest = useRef<number | null>(null);
  const sortedProviders = [...physiotherapists].sort((a, b) => {
    if (sort === "Most Experienced") {
      return (b.experienceYears ?? 0) - (a.experienceYears ?? 0);
    }
    if (sort === "Specialty") {
      return (a.specialization ?? "").localeCompare(b.specialization ?? "");
    }
    return b.rating - a.rating;
  });
  const selectedPhysiotherapist = physiotherapists.find(
    (provider) => provider.id === selectedId,
  );
  const selectedPackage = providerPackages.find(
    (item) => item.id === selectedPackageId,
  );

  const loadPackages = async (providerId: number) => {
    latestPackageRequest.current = providerId;
    setProviderPackages([]);
    setSelectedPackageId(undefined);
    setPackageError(null);
    setLoadingPackages(true);
    try {
      const packages = await providerService.getPackages(providerId);
      if (latestPackageRequest.current !== providerId) return;
      setProviderPackages(packages);
      setSelectedPackageId(packages[0]?.id);
    } catch (err) {
      if (latestPackageRequest.current !== providerId) return;
      setPackageError(getUserErrorMessage(err, "Provider packages could not be loaded. Please try again."));
    } finally {
      if (latestPackageRequest.current === providerId)
        setLoadingPackages(false);
    }
  };

  useEffect(() => {
    if (desktop && !randomSelected && selectedId === undefined) {
      const firstProvider = sortedProviders[0];
      if (firstProvider) {
        setSelectedId(firstProvider.id);
        void loadPackages(firstProvider.id);
      }
    }
  }, [desktop, randomSelected, selectedId, sortedProviders]);

  const handleContinue = async () => {
    if (randomSelected) {
      try {
        await clearSupportChoice();
        router.push("/booking/customize/nutrition-advisor");
      } catch (error) {
        Alert.alert(
          "Unable to save physiotherapist choice",
          getUserErrorMessage(error, "Your physiotherapist choice could not be saved. Please try again."),
        );
      }
      return;
    }
    const physiotherapist = physiotherapists.find(
      (provider) => provider.id === selectedId,
    );
    if (!physiotherapist || !selectedPackage) return;

    try {
      await saveSupportChoice({
        type: "physiotherapist",
        id: physiotherapist.id,
        name: physiotherapist.name,
        packageId: selectedPackage.id,
        packageName: selectedPackage.name,
        price: selectedPackage.price,
        firstSessionStartsAt: physiotherapist.validSessionStarts?.[0] ?? "",
      });
      router.push("/booking/customize/nutrition-advisor");
    } catch (error) {
      Alert.alert(
        "Unable to save physiotherapist choice",
        getUserErrorMessage(error, "Your physiotherapist choice could not be saved. Please try again."),
      );
    }
  };

  const handleChooseTrainer = async () => {
    try {
      await clearSupportChoice();
      router.push("/booking/customize/trainer-list");
    } catch (error) {
      Alert.alert(
        "Unable to switch support type",
        getUserErrorMessage(error, "The support type could not be changed. Please try again."),
      );
    }
  };

  const handleContinueSelfGuided = async () => {
    try {
      await clearSupportChoice();
      router.push("/booking/customize/nutrition-advisor");
    } catch (error) {
      Alert.alert(
        "Unable to continue without a physiotherapist",
        getUserErrorMessage(error, "Your self-guided choice could not be saved. Please try again."),
      );
    }
  };

  const continueButton = (
    <Button
      mode={mode}
      onPress={handleContinue}
      title={
        randomSelected
          ? "Match me with a physiotherapist"
          : selectedId
            ? "Continue"
            : "Select physiotherapist"
      }
      disabled={
        (!randomSelected && (!selectedId || !selectedPackageId)) ||
        loadingPackages
      }
      textStyle={desktop ? bookingTypography.button : { fontSize: 20, fontWeight: "500" }}
      style={[styles.button, desktop && styles.buttonDesktop]}
    />
  );
  const estimatedTotal =
    packagePrice == null
      ? null
      : packagePrice + (selectedPackage?.price ?? 0);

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
        <BookingSessionSummary
          gymName={gymName}
          rows={[
            { label: "Package", value: packageName ?? "—" },
            { label: "Gym price", value: formatBookingPrice(packagePrice) },
            {
              label: "Support",
              value: randomSelected
                ? "Random match"
                : selectedPhysiotherapist?.name ?? "Not selected",
            },
            {
              label: "Session package",
              value: selectedPackage?.name ?? "Choose a package",
            },
            {
              label: "Session price",
              value: formatBookingPrice(selectedPackage?.price),
            },
          ]}
          total={formatBookingPrice(estimatedTotal)}
          action={continueButton}
        />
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
          {continueButton}
        </View>
      }
    >
      <View style={[styles.intro, desktop && styles.introDesktop]}>
        <Text
          style={[
            styles.heading,
            desktop && styles.headingDesktop,
            { color: theme.foreground },
          ]}
        >
          Physiotherapist
        </Text>
        <Text
          style={[
            styles.description,
            desktop && styles.descriptionDesktop,
            { color: theme.muted },
          ]}
        >
          Pick a physiotherapist, or let us match you.
        </Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[
          styles.chips,
          desktop && styles.chipsDesktop,
        ]}
      >
        <Chip
          label="Highest rated"
          desktop={desktop}
          active={sort === "Highest Rated"}
          onPress={() => setSort("Highest Rated")}
          theme={theme}
        />
        <Chip
          label="Most experienced"
          desktop={desktop}
          active={sort === "Most Experienced"}
          onPress={() => setSort("Most Experienced")}
          theme={theme}
        />
        <Chip
          label="Specialty"
          desktop={desktop}
          active={sort === "Specialty"}
          onPress={() => setSort("Specialty")}
          theme={theme}
        />
      </ScrollView>
      <BookingProviderAlternatives
        alternateLabel="a trainer"
        onChooseAlternate={handleChooseTrainer}
        onContinueSelfGuided={handleContinueSelfGuided}
      />
      {loading ? (
        <SkeletonCards theme={theme} rows={3} variant="provider" />
      ) : error ? (
        <Text style={{ color: theme.error, paddingHorizontal: 20 }}>
          {error}
        </Text>
      ) : sortedProviders.length === 0 ? (
        <Text style={{ color: theme.muted, paddingHorizontal: 20 }}>
          No physiotherapists are available at this gym.
        </Text>
      ) : (
        <View
          style={[
            styles.providerList,
            desktop && styles.providerListDesktop,
          ]}
        >
          <Pressable
            accessibilityRole="radio"
            accessibilityLabel="Random match. We assign the best available physiotherapist for your time slot."
            accessibilityState={{ selected: randomSelected }}
            onPress={() => {
              setRandomSelected(true);
              setSelectedId(undefined);
              setSelectedPackageId(undefined);
              setProviderPackages([]);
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
              <MaterialIcons name="shuffle" size={24} color={theme.primary} />
            </View>
            <View style={styles.providerCopy}>
              <Text style={[styles.providerName, desktop && styles.providerNameDesktop, { color: theme.foreground }]}>
                Random match
              </Text>
              <Text style={[styles.experience, { color: theme.muted }]}>
                We assign the best available physiotherapist for your time slot.
              </Text>
            </View>
            <SelectionMark selected={randomSelected} theme={theme} />
          </Pressable>
          {sortedProviders.map((provider) => {
            const selected = selectedId === provider.id;
            return (
              <View
                key={provider.id}
                style={[
                  styles.providerCard,
                  desktop && styles.providerCardDesktop,
                  {
                    backgroundColor: theme.card,
                    borderColor: selected ? theme.primary : theme.border,
                  },
                ]}
              >
                <Pressable
                  accessibilityRole="radio"
                  accessibilityLabel={`Select ${provider.name}`}
                  accessibilityState={{ selected }}
                  onPress={() => {
                    setRandomSelected(false);
                    setSelectedId(provider.id);
                    void loadPackages(provider.id);
                  }}
                  style={styles.providerSelectRow}
                >
                  {provider.profilePhotoUrl ? (
                    <Image
                      source={{ uri: provider.profilePhotoUrl }}
                      style={[styles.photo, desktop && styles.photoDesktop]}
                    />
                  ) : (
                    <View
                      style={[
                        styles.photo,
                        desktop && styles.photoDesktop,
                        { backgroundColor: theme.border },
                      ]}
                    >
                      <Text style={[styles.photoText, { color: theme.primary }]}>
                        {provider.name.charAt(0)}
                      </Text>
                    </View>
                  )}
                  <View style={styles.providerCopy}>
                    <Text
                      style={[
                        styles.providerName,
                        desktop && styles.providerNameDesktop,
                        { color: theme.foreground },
                      ]}
                    >
                      {provider.name}{" "}
                      {provider.verificationStatus === "VERIFIED" && (
                        <Text style={{ color: theme.primary }}>◆</Text>
                      )}
                    </Text>
                    <Text
                      style={[
                        styles.experience,
                        desktop && styles.experienceDesktop,
                        { color: theme.muted },
                      ]}
                    >
                      {provider.specialization ?? "General physiotherapist"}
                    </Text>
                    <Text
                      style={[
                        styles.rating,
                        desktop && styles.ratingDesktop,
                        { color: theme.muted },
                      ]}
                    >
                      ☆ {provider.rating.toFixed(2)} ·{" "}
                      {provider.experienceYears === null
                        ? "Experience not listed"
                        : `${provider.experienceYears} yrs experience`}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.radio,
                      {
                        backgroundColor: selected
                          ? theme.primary
                          : "transparent",
                        borderColor: selected ? theme.primary : theme.border,
                      },
                    ]}
                  >
                    {selected && <Text style={styles.check}>✓</Text>}
                  </View>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`View ${provider.name}'s profile`}
                  onPress={() => router.push(`/physiotherapist/${provider.id}`)}
                  style={[
                    styles.viewProfileButton,
                    desktop && styles.viewProfileButtonDesktop,
                  ]}
                >
                  <Text
                    style={[
                      styles.viewProfileText,
                      desktop && styles.viewProfileTextDesktop,
                      { color: theme.primary },
                    ]}
                  >
                    VIEW PROFILE
                  </Text>
                  <MaterialIcons
                    name="chevron-right"
                    size={18}
                    color={theme.primary}
                  />
                </Pressable>
              </View>
            );
          })}
        </View>
      )}
      {selectedId ? (
        <View
          style={[
            styles.packageSection,
            desktop && styles.packageSectionDesktop,
          ]}
        >
          <Text
            style={[
              styles.packageTitle,
              desktop && styles.packageTitleDesktop,
              { color: theme.foreground },
            ]}
          >
            Session price
          </Text>
          <Text
            style={[
              styles.packageSubtitle,
              desktop && styles.packageSubtitleDesktop,
              { color: theme.muted },
            ]}
          >
            Choose a package with{" "}
            {selectedPhysiotherapist?.name ?? "a physiotherapist"}.
          </Text>
          <View
            style={[
              styles.packageList,
              desktop && styles.packageListDesktop,
            ]}
          >
            {providerPackages.map((pkg) => {
              const isSelected = selectedPackageId === pkg.id;
              return (
                <Pressable
                  key={pkg.id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => setSelectedPackageId(pkg.id)}
                  style={desktop && styles.packagePressableDesktop}
                >
                  <View
                    style={[
                      styles.packageCard,
                      desktop && styles.packageCardDesktop,
                      {
                        backgroundColor: theme.card,
                        borderColor: isSelected
                          ? theme.primary
                          : theme.border,
                      },
                    ]}
                  >
                    <View style={styles.packageCopy}>
                      <Text
                        style={[
                          styles.packageName,
                          desktop && styles.packageNameDesktop,
                          { color: theme.foreground },
                        ]}
                      >
                        {pkg.name}
                      </Text>
                      <Text
                        style={[
                          styles.packageDetail,
                          desktop && styles.packageDetailDesktop,
                          { color: theme.muted },
                        ]}
                      >
                        {pkg.sessions
                          ? desktop
                            ? `${pkg.sessions} Rehab Sessions`
                            : `${pkg.sessions} sessions`
                          : pkg.duration
                            ? `${pkg.duration} days`
                            : "Provider package"}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.price,
                        desktop && styles.priceDesktop,
                        { color: theme.primary },
                      ]}
                    >
                      ETB {pkg.price.toFixed(2)}
                    </Text>
                    {desktop ? (
                      <SelectionMark selected={isSelected} theme={theme} />
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
            {loadingPackages ? (
              <Text style={{ color: theme.muted }}>
                Loading provider packages…
              </Text>
            ) : null}
            {packageError ? (
              <View style={{ gap: 8, paddingVertical: 8 }}>
                <Text style={{ color: theme.error }}>{packageError}</Text>
                <Pressable accessibilityRole="button" onPress={() => selectedId && void loadPackages(selectedId)}>
                  <Text style={{ color: theme.primary, fontWeight: "700" }}>Retry loading packages</Text>
                </Pressable>
              </View>
            ) : null}
            {selectedId && !loadingPackages && !packageError && providerPackages.length === 0 ? (
              <Text style={{ color: theme.muted }}>
                No packages are available for this provider.
              </Text>
            ) : null}
          </View>
        </View>
      ) : null}
    </BookingCustomizeLayout>
  );
}

function Chip({ label, active, onPress, theme, desktop }: any) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: active ? theme.primary : theme.card,
          borderColor: active ? theme.primary : theme.border,
        },
      ]}
    >
      <Text
        style={[
          styles.chipText,
          desktop && styles.chipTextDesktop,
          { color: active ? "#fff" : theme.foreground },
        ]}
      >
        {label}
      </Text>
    </Pressable>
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
      {selected ? <Text style={styles.check}>✓</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  intro: { marginHorizontal: 20, marginTop: 20, marginBottom: 14 },
  introDesktop: { marginHorizontal: 0, marginTop: 14, marginBottom: 4 },
  heading: { fontSize: 25, fontWeight: "700", marginBottom: 5 },
  headingDesktop: { ...bookingTypography.pageTitle },
  description: { fontSize: 15, lineHeight: 21 },
  descriptionDesktop: { ...bookingTypography.body },
  chips: { gap: 8, paddingHorizontal: 20, paddingBottom: 18 },
  chipsDesktop: { paddingHorizontal: 0, paddingBottom: 12 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 22,
    borderWidth: 1,
    minHeight: 38,
    justifyContent: "center",
  },
  photoDesktop: { width: 44, height: 44 },
  chipText: { fontSize: 13, fontWeight: "500" },
  chipTextDesktop: { ...bookingTypography.secondary, fontWeight: "500" },
  providerList: { gap: 12, paddingHorizontal: 20 },
  providerListDesktop: { gap: 10, paddingHorizontal: 0 },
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
    minHeight: 68,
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
  providerCard: {
    minHeight: 104,
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 14,
    gap: 8,
    width: "100%",
  },
  providerCardDesktop: {
    minHeight: 86,
    borderRadius: 14,
    padding: 12,
    gap: 4,
  },
  providerSelectRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  viewProfileButton: {
    alignSelf: "flex-end",
    minHeight: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  viewProfileButtonDesktop: { minHeight: 20 },
  viewProfileText: {
    fontSize: 13,
    fontWeight: "500",
    letterSpacing: 1,
  },
  viewProfileTextDesktop: { ...bookingTypography.caption, fontWeight: "700" },
  photo: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  photoText: { fontWeight: "700", fontSize: 20 },
  providerCopy: { flex: 1, gap: 4 },
  providerName: { fontSize: 17, fontWeight: "600" },
  providerNameDesktop: { ...bookingTypography.sectionTitle },
  rating: { fontSize: 13 },
  experience: { fontSize: 14, lineHeight: 19 },
  experienceDesktop: { ...bookingTypography.secondary },
  ratingDesktop: { ...bookingTypography.caption },
  radio: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  check: { color: "#fff", fontWeight: "800" },
  packageSection: { paddingHorizontal: 20, paddingTop: 30 },
  packageSectionDesktop: { paddingHorizontal: 0, paddingTop: 18 },
  packageTitle: { fontSize: 24, fontWeight: "800" },
  packageTitleDesktop: { ...bookingTypography.sectionTitle },
  packageSubtitle: { marginTop: 5, fontSize: 14 },
  packageSubtitleDesktop: { ...bookingTypography.secondary, marginTop: 3 },
  packageList: { gap: 12, marginTop: 16 },
  packageListDesktop: { flexDirection: "row", gap: 8, marginTop: 10 },
  packagePressableDesktop: { flex: 1, minWidth: 0 },
  packageCard: {
    minHeight: 84,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  packageCardDesktop: { minHeight: 58, padding: 10, borderWidth: 1.5, gap: 8 },
  packageCopy: { flex: 1, gap: 5 },
  packageName: { fontSize: 16, fontWeight: "700" },
  packageNameDesktop: { ...bookingTypography.secondary, fontWeight: "700" },
  packageDetail: { fontSize: 13 },
  packageDetailDesktop: { ...bookingTypography.caption },
  price: { fontSize: 15, fontWeight: "800" },
  priceDesktop: { ...bookingTypography.body, fontWeight: "800" },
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
  button: { minHeight: 64, borderRadius: 18 },
  buttonDesktop: { minHeight: 38, borderRadius: 9 },
});
