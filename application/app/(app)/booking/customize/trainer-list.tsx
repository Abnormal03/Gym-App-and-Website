import { useEffect, useMemo, useRef, useState } from "react";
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
  BookingCustomizeLayout,
  BookingProviderAlternatives,
  BookingSessionSummary,
  formatBookingCheckIn,
  formatBookingDuration,
  formatBookingPrice,
} from "../../../../src/components/booking/BookingCustomizeLayout";
import { bookingTypography } from "../../../../src/components/booking/bookingTypography";
import { getUserErrorMessage } from "../../../../src/utils/apiError";

export default function TrainerListScreen() {
  const { theme, mode } = useTheme();
  const { width } = useWindowDimensions();
  const desktop = Platform.OS === "web" && width >= 960;
  const router = useRouter();
  const saveSupportChoice = useBookingStore((store) => store.saveSupportChoice);
  const clearSupportChoice = useBookingStore((store) => store.clearSupportChoice);
  const gymName = useBookingStore((store) => store.gymName);
  const gymId = useBookingStore((store) => store.gymId);
  const packageName = useBookingStore((store) => store.packageName);
  const packagePrice = useBookingStore((store) => store.packagePrice);
  const slotStart = useBookingStore((store) => store.slotStart);
  const durationHours = useBookingStore((store) => store.durationHours);
  const providerWindowEnd =
    slotStart && durationHours
      ? buildProviderWindowEnd(slotStart, durationHours)
      : undefined;
  const {
    providers: dbTrainers,
    loading,
    error,
  } = useProviders(
    gymId ?? undefined,
    "TRAINER",
    slotStart ?? undefined,
    providerWindowEnd,
    true,
  );
  const trainers = useMemo(
    () =>
      dbTrainers.map((provider) => ({
        ...provider,
        rating: provider.rating ?? provider.ratingAvg ?? 0,
        profilePhotoAsset: undefined as number | undefined,
        profilePhotoUrl: provider.profilePhotoUrl ?? provider.photoUrl ?? null,
        specialization:
          provider.specialization ??
          provider.specializations?.join(", ") ??
          null,
      })),
    [dbTrainers],
  );
  const [selectedId, setSelectedId] = useState<number>();
  const [trainerPackages, setTrainerPackages] = useState<
    ProviderPackage[] | null
  >(null);
  const [sort, setSort] = useState("Highest rated");
  const [selectedPkgId, setSelectedPkgId] = useState<number>();
  const [randomSelected, setRandomSelected] = useState(false);
  const [trainerOffers, setTrainerOffers] = useState<Array<{ providerPackageId: number; name: string; sessionCount: number; validityDays: number; price: number }>>([]);
  const [offersError, setOffersError] = useState<string | null>(null);
  const [trainerOffersLoading, setTrainerOffersLoading] = useState(true);
  const [trainerPackageError, setTrainerPackageError] = useState<string | null>(null);
  const latestPackageRequest = useRef<number | null>(null);

  useEffect(() => {
    if (!gymId) {
      setTrainerOffersLoading(false);
      return;
    }
    let active = true;
    setTrainerOffersLoading(true);
    setOffersError(null);
    providerService
      .getTrainerOffers(gymId)
      .then((offers) => {
        if (active) setTrainerOffers(offers);
      })
      .catch((err: unknown) => {
        if (active)
          setOffersError(getUserErrorMessage(err, "Trainer packages could not be loaded. Please try again."));
      })
      .finally(() => {
        if (active) setTrainerOffersLoading(false);
      });
    return () => {
      active = false;
    };
  }, [gymId]);

  const sortedTrainers = useMemo(() => {
    if (sort === "Most experienced") {
      return [...trainers].sort(
        (a, b) => (b.experienceYears ?? 0) - (a.experienceYears ?? 0),
      );
    }
    if (sort === "Specialty") {
      return [...trainers].sort((a, b) =>
        (a.specialization ?? "").localeCompare(b.specialization ?? ""),
      );
    }
    return [...trainers].sort((a, b) => b.rating - a.rating);
  }, [sort, trainers]);
  const privateTrainers = sortedTrainers.filter((trainer) => trainer.gymId == null);
  const selectedTrainer = trainers.find((trainer) => trainer.id === selectedId);
  const selectedTrainerPackage = trainerPackages?.find(
    (pkg) => pkg.id === selectedPkgId,
  );
  const selectedTrainerOffer = trainerOffers.find(
    (offer) => offer.providerPackageId === selectedPkgId,
  );

  const loadPackages = async (id: number) => {
    latestPackageRequest.current = id;
    setTrainerPackages(null);
    setSelectedPkgId(undefined);
    setTrainerPackageError(null);
    try {
      const availablePackages = await providerService.getPackages(id);
      if (latestPackageRequest.current !== id) return;
      setTrainerPackages(availablePackages);
      setSelectedPkgId(availablePackages[0]?.id);
      if (availablePackages.length === 0) {
        Alert.alert(
          "No packages available",
          "This trainer has no bookable packages right now.",
        );
      }
    } catch (err) {
      if (latestPackageRequest.current !== id) return;
      setTrainerPackageError(getUserErrorMessage(err, "Trainer packages could not be loaded. Please try again."));
      setTrainerPackages([]);
    } finally {
      if (latestPackageRequest.current === id)
        latestPackageRequest.current = null;
    }
  };

  useEffect(() => {
    if (desktop && !randomSelected && selectedId === undefined) {
      const firstTrainer = privateTrainers[0];
      if (firstTrainer) {
        setSelectedId(firstTrainer.id);
        void loadPackages(firstTrainer.id);
      }
    }
  }, [desktop, privateTrainers, randomSelected, selectedId]);

  const handleContinue = async () => {
    if (randomSelected) {
      try {
        const offer = trainerOffers.find((item) => item.providerPackageId === selectedPkgId);
        if (!offer || !slotStart) return;
        await saveSupportChoice({ type: 'trainer', assignmentMode: 'RANDOM_GYM', id: 0, name: 'Any available gym trainer', packageId: offer.providerPackageId, packageName: offer.name, price: offer.price, firstSessionStartsAt: slotStart });
        router.push("/booking/customize/nutrition-advisor");
      } catch (error) {
        Alert.alert(
          "Unable to save trainer choice",
          getUserErrorMessage(error, "Your trainer choice could not be saved. Please try again."),
        );
      }
      return;
    }
    const trainer = trainers.find((item) => item.id === selectedId);
    const selectedPackage = trainerPackages?.find(
      (item) => item.id === selectedPkgId,
    );
    if (!trainer || !selectedPackage) return;

    try {
      await saveSupportChoice({
        type: "trainer",
        id: trainer.id,
        name: trainer.name,
        packageId: selectedPackage.id,
        packageName: selectedPackage.name,
        price: selectedPackage.price,
        firstSessionStartsAt: trainer.validSessionStarts?.[0] ?? "",
      });
      router.push("/booking/customize/nutrition-advisor");
    } catch (error) {
      Alert.alert(
        "Unable to save trainer choice",
        getUserErrorMessage(error, "Your trainer choice could not be saved. Please try again."),
      );
    }
  };

  const handleChoosePhysiotherapist = async () => {
    try {
      await clearSupportChoice();
      router.push("/booking/customize/physiotherapist-list");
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
        "Unable to continue without a trainer",
        getUserErrorMessage(error, "Your self-guided choice could not be saved. Please try again."),
      );
    }
  };

  const trainerPrice = randomSelected
    ? selectedTrainerOffer?.price
    : selectedTrainerPackage?.price;
  const estimatedTotal =
    packagePrice == null
      ? null
      : packagePrice + (trainerPrice ?? 0);
  const canContinue = randomSelected
    ? Boolean(selectedTrainerOffer)
    : Boolean(selectedId && selectedTrainerPackage);
  const selectedSupportName = randomSelected
    ? "Any available gym trainer"
    : selectedTrainer?.name ?? "Not selected";
  const selectedPackageName = randomSelected
    ? selectedTrainerOffer?.name
    : selectedTrainerPackage?.name;
  const selectedPackagePrice = randomSelected
    ? selectedTrainerOffer?.price
    : selectedTrainerPackage?.price;
  const continueButton = (
    <Button
      mode={mode}
      title={randomSelected ? "Match me with a trainer" : "Continue"}
      onPress={handleContinue}
      style={[styles.button, desktop && styles.buttonDesktop]}
      textStyle={desktop ? bookingTypography.button : { fontSize: 20, fontWeight: "500" }}
      disabled={!canContinue}
    />
  );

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
            { label: "Check-in", value: formatBookingCheckIn(slotStart) },
            {
              label: "Duration",
              value: formatBookingDuration(durationHours),
            },
            { label: "Support", value: selectedSupportName },
            {
              label: "Session package",
              value: selectedPackageName ?? "Choose a package",
            },
            {
              label: "Session price",
              value: formatBookingPrice(selectedPackagePrice),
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
            styles.title,
            desktop && styles.titleDesktop,
            { color: theme.foreground },
          ]}
        >
          Personal trainer
        </Text>
            <Text style={[styles.description, desktop && styles.descriptionDesktop, { color: theme.muted }]}>
              Pick a trainer, or let us match you.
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
              onPress={() => setSort(item)}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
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
      <BookingProviderAlternatives
        alternateLabel="a physiotherapist"
        onChooseAlternate={handleChoosePhysiotherapist}
        onContinueSelfGuided={handleContinueSelfGuided}
      />
      {loading || trainerOffersLoading ? (
            <SkeletonCards theme={theme} rows={3} variant="provider" />
      ) : error ? (
            <Text style={{ color: theme.error, paddingHorizontal: 20 }}>
              {error}
            </Text>
      ) : privateTrainers.length === 0 && trainerOffers.length === 0 ? (
            <Text style={{ color: theme.muted, paddingHorizontal: 20 }}>
              No trainers are available at this gym during your booking hours.
            </Text>
      ) : (
        <View style={[styles.list, desktop && styles.listDesktop]}>
              <Pressable
                accessibilityRole="radio"
                accessibilityLabel="Random match. We assign the best available trainer for your time slot."
                accessibilityState={{ selected: randomSelected }}
                onPress={() => {
                  setRandomSelected(true);
                  setSelectedId(undefined);
                  setSelectedPkgId(undefined);
                  setTrainerPackages([]);
                  latestPackageRequest.current = null;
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
                <View style={[styles.randomIcon, desktop && styles.randomIconDesktop, { backgroundColor: mode === "dark" ? "#263553" : "#E8EEFF" }]}>
                  <MaterialIcons name="shuffle" size={desktop ? 24 : 28} color={theme.primary} />
                </View>
                <View style={styles.trainerCopy}>
                  <Text style={[styles.name, desktop && styles.nameDesktop, { color: theme.foreground }]}>Random match</Text>
                  <Text style={[styles.specialty, desktop && styles.specialtyDesktop, { color: theme.muted }]}>
                    We assign the best available trainer for your time slot.
                  </Text>
                </View>
                <SelectionMark selected={randomSelected} theme={theme} />
              </Pressable>
              {randomSelected && (
                <View style={{ gap: 10, paddingHorizontal: 4 }}>
                  <Text style={[styles.specialty, desktop && styles.specialtyDesktop, { color: theme.muted }]}>Choose a package. We randomly assign an available gym trainer who offers these same terms.</Text>
                  {offersError ? <View style={{ gap: 8 }}><Text style={{ color: theme.error }}>{offersError}</Text><Pressable accessibilityRole="button" onPress={() => {
                    if (!gymId) return;
                    setTrainerOffersLoading(true);
                    setOffersError(null);
                    void providerService.getTrainerOffers(gymId).then(setTrainerOffers).catch((err: unknown) => setOffersError(getUserErrorMessage(err, "Trainer packages could not be loaded. Please try again."))).finally(() => setTrainerOffersLoading(false));
                  }}><Text style={{ color: theme.primary, fontWeight: "700" }}>Retry loading packages</Text></Pressable></View> : trainerOffers.map((offer) => {
                    const selected = selectedPkgId === offer.providerPackageId;
                    return <Pressable key={offer.providerPackageId} onPress={() => setSelectedPkgId(offer.providerPackageId)} accessibilityRole="radio" accessibilityState={{ selected }} style={[styles.trainerCard, styles.randomOfferCard, desktop && styles.trainerCardDesktop, { backgroundColor: theme.card, borderColor: selected ? theme.primary : theme.border }]}>
                      <View style={styles.trainerCopy}><Text style={[styles.name, desktop && styles.nameDesktop, { color: theme.foreground }]}>{offer.name}</Text><Text style={[styles.specialty, desktop && styles.specialtyDesktop, { color: theme.muted }]}>{offer.sessionCount} sessions · valid {offer.validityDays} days</Text><Text style={[styles.meta, desktop && styles.metaDesktop, { color: theme.primary, fontWeight: '700' }]}>ETB {Number(offer.price).toFixed(2)}</Text></View>
                      <SelectionMark selected={selected} theme={theme} />
                    </Pressable>;
                  })}
                  {!trainerOffers.length && !offersError && <Text style={[styles.specialty, { color: theme.muted }]}>No trainer packages are listed at this gym.</Text>}
                </View>
              )}
              {privateTrainers.map((trainer) => {
                const selected = trainer.id === selectedId;
                return (
                  <View
                    key={trainer.id}
                    style={[
                      styles.trainerCard,
                      desktop && styles.trainerCardDesktop,
                      {
                        backgroundColor: theme.card,
                        borderColor: selected ? theme.primary : theme.border,
                      },
                    ]}
                  >
                    <Pressable
                      onPress={() => {
                        setRandomSelected(false);
                        latestPackageRequest.current = null;
                        setSelectedId(trainer.id);
                        void loadPackages(trainer.id);
                      }}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      accessibilityLabel={`Select ${trainer.name}`}
                      style={styles.trainerSelectRow}
                    >
                      <View style={styles.photoWrap}>
                        {trainer.profilePhotoAsset ? (
                          <Image source={trainer.profilePhotoAsset} style={[styles.photo, desktop && styles.photoDesktop]} />
                        ) : trainer.profilePhotoUrl ? (
                          <Image
                            source={{ uri: trainer.profilePhotoUrl }}
                            style={[styles.photo, desktop && styles.photoDesktop]}
                          />
                        ) : (
                          <View
                            style={[
                              styles.photo,
                              desktop && styles.photoDesktop,
                              styles.photoPlaceholder,
                              { backgroundColor: theme.border },
                            ]}
                          >
                            <Text style={[styles.photoText, { color: theme.primary }]}>
                              {trainer.name.charAt(0)}
                            </Text>
                          </View>
                        )}
                      </View>
                      <View style={styles.trainerCopy}>
                        <View style={styles.nameRow}>
                          <Text
                            style={[styles.name, desktop && styles.nameDesktop, { color: theme.foreground }]}
                          >
                            {trainer.name}
                          </Text>
                          {/* {trainer.verificationStatus === "VERIFIED" && (
                          <Text
                            style={[styles.verified, { color: theme.success }]}
                            accessibilityLabel="Verified trainer"
                          >
                            ◆
                          </Text>
                        )} */}
                        </View>
                        <Text style={[styles.specialty, desktop && styles.specialtyDesktop, { color: theme.muted }]}>
                          {trainer.specialization ?? "General trainer"}
                        </Text>
                        <Text style={[styles.meta, desktop && styles.metaDesktop, { color: theme.primary, fontWeight: "600" }]}>
                          {trainer.gymId == null ? "Private trainer · works across gyms" : "Gym-affiliated trainer"}
                        </Text>
                        <Text style={[styles.meta, desktop && styles.metaDesktop, { color: theme.muted }]}>
                          ☆ {trainer.rating.toFixed(2)} · {trainer.experienceYears === null ? "Experience not listed" : `${trainer.experienceYears} yrs experience`}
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
                      accessibilityLabel={`View ${trainer.name}'s profile`}
                      onPress={() => router.push(`/trainer/${trainer.id}`)}
                      style={[
                        styles.viewProfileButton,
                        desktop && styles.viewProfileButtonDesktop,
                      ]}
                    >
                      <Text
                        style={[
                          styles.viewProfileText,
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
          {selectedId && trainerPackages === null && !loading ? (
            <Text style={{ color: theme.muted, paddingHorizontal: 20 }}>
              Loading trainer packages…
            </Text>
          ) : null}
          {selectedId && trainerPackageError ? (
            <View style={{ gap: 8, paddingHorizontal: 20, paddingVertical: 8 }}>
              <Text style={{ color: theme.error }}>{trainerPackageError}</Text>
              <Pressable accessibilityRole="button" onPress={() => selectedId && void loadPackages(selectedId)}>
                <Text style={{ color: theme.primary, fontWeight: "700" }}>Retry loading packages</Text>
              </Pressable>
            </View>
          ) : null}
          {selectedId && trainerPackages?.length === 0 && !trainerPackageError ? (
            <Text style={{ color: theme.muted, paddingHorizontal: 20 }}>This trainer has no bookable packages right now.</Text>
          ) : null}
          {selectedPkgId && !randomSelected && (
            <View style={[styles.packageSection, desktop && styles.packageSectionDesktop]}>
              <Text style={[styles.packageTitle, desktop && styles.packageTitleDesktop, { color: theme.foreground }]}>
                Session price
              </Text>
              <Text style={[styles.packageSubtitle, desktop && styles.packageSubtitleDesktop, { color: theme.muted }]}>
                Trainer session with{" "}
                {trainers.find((trainer) => trainer.id === selectedId)?.name}.
              </Text>
              <View style={[styles.packageList, desktop && styles.packageListDesktop]}>
                {trainerPackages &&
                  trainerPackages.length > 0 &&
                  trainerPackages.map((pkg) => {
                    return (
                      <Pressable
                        accessibilityRole="radio"
                        accessibilityState={{ selected: selectedPkgId === pkg.id }}
                        style={desktop && styles.packagePressableDesktop}
                        onPress={() => setSelectedPkgId(pkg.id)}
                        key={pkg.id}
                      >
                        <View
                          style={[
                            styles.packageCard,
                            desktop && styles.packageCardDesktop,
                            {
                              backgroundColor: theme.card,
                              borderColor:
                                selectedPkgId === pkg.id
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
                                ? String(pkg.sessions) + " sessions"
                                : pkg.duration
                                  ? String(pkg.duration) + " days"
                                  : "Provider package"}
                            </Text>
                          </View>
                          <Text
                            style={[
                              styles.packagePrice,
                              desktop && styles.packagePriceDesktop,
                              {
                                color: theme.primary,
                                fontSize: desktop
                                  ? bookingTypography.body.fontSize
                                  : 18,
                              },
                            ]}
                          >
                            {pkg.price}
                            <Text
                              style={{
                                color: theme.muted,
                                fontSize: desktop
                                  ? bookingTypography.caption.fontSize
                                  : 12,
                              }}
                            >
                              {"  "}
                              ETB
                            </Text>
                          </Text>
                          {desktop ? (
                            <SelectionMark
                              selected={selectedPkgId === pkg.id}
                              theme={theme}
                            />
                          ) : null}
                        </View>
                      </Pressable>
                    );
                  })}
              </View>
            </View>
          )}
    </BookingCustomizeLayout>
  );
}

function SelectionMark({
  selected,
  theme,
}: {
  selected: boolean;
  theme: ReturnType<typeof useTheme>["theme"];
}) {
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
  safe: { flex: 1 },
  screen: { flex: 1, width: "100%", maxWidth: 1960, alignSelf: "center" },
  content: { paddingBottom: 150 },
  packageSection: { paddingHorizontal: 20, paddingTop: 28 },
  packageTitle: { fontSize: 20, fontWeight: "700" },
  packageSubtitle: { marginTop: 6, fontSize: 14, lineHeight: 20 },
  packageList: { gap: 12, marginTop: 16 },
  packageCard: {
    minHeight: 84,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  packageRadio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  packageCheck: { color: "#fff", fontSize: 14, fontWeight: "800" },
  packageCopy: { flex: 1, gap: 5 },
  packageNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  packageName: { fontSize: 15, fontWeight: "700" },
  packageDetail: { fontSize: 13 },
  recommended: {
    fontFamily: "monospace",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1,
  },
  packagePrice: { fontSize: 15, fontWeight: "700" },
  intro: { marginHorizontal: 20, marginTop: 20, marginBottom: 14 },
  title: { fontSize: 25, fontWeight: "700", marginBottom: 5 },
  description: { fontSize: 15, lineHeight: 21 },
  filters: { paddingHorizontal: 20, gap: 8, paddingBottom: 20 },
  filter: {
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 9,
    minHeight: 38,
    justifyContent: "center",
  },
  filterText: {
    fontSize: 13,
    fontWeight: "500",
    textAlign: "center",
  },
  list: { paddingHorizontal: 20, gap: 12 },
  randomCard: {
    minHeight: 90,
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  randomCardUnselected: { borderStyle: "dashed" },
  randomIcon: {
    width: 56,
    height: 56,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  trainerCard: {
    minHeight: 104,
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 14,
    gap: 8,
    width: "100%",
  },
  trainerSelectRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  viewProfileButton: {
    alignSelf: "flex-end",
    minHeight: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  viewProfileText: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1,
  },
  photoWrap: { position: "relative" },
  photo: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#E6ECFF",
  },
  photoPlaceholder: { alignItems: "center", justifyContent: "center" },
  online: {
    position: "absolute",
    right: -4,
    bottom: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    color: "#04281E",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: "800",
  },
  trainerCopy: { flex: 1, gap: 4 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  name: { fontSize: 17, fontWeight: "600" },
  verified: { fontSize: 17 },
  meta: { fontSize: 13 },
  specialty: { fontSize: 14 },
  radio: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: "#DFE5EF",
    alignItems: "center",
    justifyContent: "center",
  },
  check: { color: "#fff", fontSize: 13, fontWeight: "800" },
  bottom: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 24,
    borderTopWidth: 1,
    borderTopColor: "#DFE5EF",
  },
  button: { minHeight: 64, borderRadius: 18 },
  introDesktop: { marginHorizontal: 0, marginTop: 14, marginBottom: 4 },
  titleDesktop: { ...bookingTypography.pageTitle },
  filtersDesktop: { paddingHorizontal: 0, paddingBottom: 12 },
  filterTextDesktop: { ...bookingTypography.secondary, fontWeight: "500" },
  listDesktop: { paddingHorizontal: 0, gap: 10 },
  randomCardDesktop: {
    minHeight: 68,
    borderRadius: 14,
    padding: 12,
    gap: 12,
  },
  randomIconDesktop: { width: 40, height: 40, borderRadius: 10 },
  randomOfferCard: { minHeight: 74 },
  trainerCardDesktop: {
    minHeight: 86,
    borderRadius: 14,
    padding: 12,
    gap: 4,
  },
  photoDesktop: { width: 44, height: 44, borderRadius: 22 },
  photoText: { fontSize: 18, fontWeight: "700" },
  viewProfileButtonDesktop: { minHeight: 18 },
  packageSectionDesktop: { paddingHorizontal: 0, paddingTop: 18 },
  packageTitleDesktop: { ...bookingTypography.sectionTitle },
  packageSubtitleDesktop: { ...bookingTypography.secondary, marginTop: 3 },
  packageListDesktop: { flexDirection: "row", gap: 8, marginTop: 10 },
  packagePressableDesktop: { flex: 1, minWidth: 0 },
  packageCardDesktop: { minHeight: 58, padding: 10, borderWidth: 1.5, gap: 8 },
  packageNameDesktop: { ...bookingTypography.secondary, fontWeight: "700" },
  packageDetailDesktop: { ...bookingTypography.caption },
  packagePriceDesktop: { fontWeight: "800" },
  buttonDesktop: { minHeight: 38, borderRadius: 9 },
  descriptionDesktop: { ...bookingTypography.body },
  nameDesktop: { ...bookingTypography.sectionTitle },
  specialtyDesktop: { ...bookingTypography.secondary },
  metaDesktop: { ...bookingTypography.caption },
});
