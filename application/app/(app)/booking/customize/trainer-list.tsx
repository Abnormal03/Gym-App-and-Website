import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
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

type states = "Select Trainer" | "Select Package" | "Continue";

export default function TrainerListScreen() {
  const { theme, mode } = useTheme();
  const router = useRouter();
  const saveSupportChoice = useBookingStore((store) => store.saveSupportChoice);
  const clearSupportChoice = useBookingStore((store) => store.clearSupportChoice);
  const gymName = useBookingStore((store) => store.gymName);
  const gymId = useBookingStore((store) => store.gymId);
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
  const [sort, setSort] = useState("Highest Rated");
  const [selectedPkgId, setSelectedPkgId] = useState<number>();
  const [randomSelected, setRandomSelected] = useState(false);
  const [trainerOffers, setTrainerOffers] = useState<Array<{ providerPackageId: number; name: string; sessionCount: number; validityDays: number; price: number }>>([]);
  const [offersError, setOffersError] = useState<string | null>(null);

  useEffect(() => {
    if (!gymId) return;
    providerService.getTrainerOffers(gymId).then(setTrainerOffers).catch((err) => setOffersError(err instanceof Error ? err.message : 'Unable to load trainer packages'));
  }, [gymId]);

  const [state, setState] = useState<states>("Select Trainer");
  const sortedTrainers = useMemo(() => {
    if (sort === "Most Experienced") {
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

  const pkgs = async (id: number) => {
    setTrainerPackages(null);
    setSelectedPkgId(undefined);
    setState("Select Package");
    try {
      const availablePackages = await providerService.getPackages(id);
      setTrainerPackages(availablePackages);
      setSelectedPkgId(availablePackages[0]?.id);
      if (availablePackages.length > 0) setState("Continue");
      if (availablePackages.length === 0) {
        Alert.alert(
          "No packages available",
          "This trainer has no bookable packages right now.",
        );
      }
    } catch (err) {
      Alert.alert(
        "Unable to load packages",
        err instanceof Error ? err.message : String(err),
      );
      setTrainerPackages([]);
    }
  };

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
          error instanceof Error ? error.message : String(error),
        );
      }
      return;
    }
    const trainer = trainers.find((item) => item.id === selectedId);
    const selectedPackage = trainerPackages?.find(
      (item) => item.id === selectedPkgId,
    );
    if (!trainer || !selectedPackage || state !== "Continue") return;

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
        error instanceof Error ? error.message : String(error),
      );
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
      <View style={styles.screen}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <ScreenHeader
            title="Customize session"
            subtitle={gymName ?? "Selected gym"}
            hideAccountButton
            boxedBackButton
          />
          <View style={styles.intro}>
            <Text style={[styles.title, { color: theme.foreground }]}>Personal trainer</Text>
            <Text style={[styles.description, { color: theme.muted }]}>
              Pick a trainer, or let us match you.
            </Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filters}
          >
            {["Highest Rated", "Most Experienced", "Specialty"].map((item) => {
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
            <Text style={{ color: theme.error, paddingHorizontal: 20 }}>
              {error}
            </Text>
          ) : privateTrainers.length === 0 && trainerOffers.length === 0 ? (
            <Text style={{ color: theme.muted, paddingHorizontal: 20 }}>
              No trainers are available at this gym during your booking hours.
            </Text>
          ) : (
            <View style={styles.list}>
              <Pressable
                accessibilityRole="radio"
                accessibilityLabel="Random match. We assign the best available trainer for your time slot."
                accessibilityState={{ selected: randomSelected }}
                onPress={() => {
                  setRandomSelected(true);
                  setSelectedId(undefined);
                  setSelectedPkgId(undefined);
                  setTrainerPackages([]);
                  setState("Select Package");
                }}
                style={[
                  styles.randomCard,
                  {
                    backgroundColor: theme.card,
                    borderColor: randomSelected ? theme.primary : theme.muted,
                  },
                  !randomSelected && styles.randomCardUnselected,
                ]}
              >
                <View style={[styles.randomIcon, { backgroundColor: mode === "dark" ? "#263553" : "#E8EEFF" }]}>
                  <MaterialIcons name="shuffle" size={28} color={theme.primary} />
                </View>
                <View style={styles.trainerCopy}>
                  <Text style={[styles.name, { color: theme.foreground }]}>Random match</Text>
                  <Text style={[styles.specialty, { color: theme.muted }]}>
                    We assign the best available trainer for your time slot.
                  </Text>
                </View>
                <SelectionMark selected={randomSelected} theme={theme} />
              </Pressable>
              {randomSelected && (
                <View style={{ gap: 10, paddingHorizontal: 4 }}>
                  <Text style={[styles.specialty, { color: theme.muted }]}>Choose a package. We randomly assign an available gym trainer who offers these same terms.</Text>
                  {offersError ? <Text style={{ color: theme.error }}>{offersError}</Text> : trainerOffers.map((offer) => {
                    const selected = selectedPkgId === offer.providerPackageId;
                    return <Pressable key={offer.providerPackageId} onPress={() => { setSelectedPkgId(offer.providerPackageId); setState('Continue'); }} accessibilityRole="radio" accessibilityState={{ selected }} style={[styles.trainerCard, { backgroundColor: theme.card, borderColor: selected ? theme.primary : theme.border }]}>
                      <View style={styles.trainerCopy}><Text style={[styles.name, { color: theme.foreground }]}>{offer.name}</Text><Text style={[styles.specialty, { color: theme.muted }]}>{offer.sessionCount} sessions · valid {offer.validityDays} days</Text><Text style={[styles.meta, { color: theme.primary, fontWeight: '700' }]}>ETB {Number(offer.price).toFixed(2)}</Text></View>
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
                      {
                        backgroundColor: theme.card,
                        borderColor: selected ? theme.primary : theme.border,
                      },
                    ]}
                  >
                    <Pressable
                      onPress={() => {
                        setRandomSelected(false);
                        setState("Select Package");
                        setSelectedId(trainer.id);
                        pkgs(trainer.id);
                      }}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      accessibilityLabel={`Select ${trainer.name}`}
                      style={styles.trainerSelectRow}
                    >
                      <View style={styles.photoWrap}>
                        {trainer.profilePhotoAsset ? (
                          <Image source={trainer.profilePhotoAsset} style={styles.photo} />
                        ) : trainer.profilePhotoUrl ? (
                          <Image
                            source={{ uri: trainer.profilePhotoUrl }}
                            style={styles.photo}
                          />
                        ) : (
                          <View
                            style={[
                              styles.photo,
                              styles.photoPlaceholder,
                              { backgroundColor: theme.border },
                            ]}
                          >
                            <Text style={{ color: theme.primary, fontSize: 20, fontWeight: "600" }}>
                              {trainer.name.charAt(0)}
                            </Text>
                          </View>
                        )}
                      </View>
                      <View style={styles.trainerCopy}>
                        <View style={styles.nameRow}>
                          <Text
                            style={[styles.name, { color: theme.foreground }]}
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
                        <Text
                          style={[styles.specialty, { color: theme.muted }]}
                        >
                          {trainer.specialization ?? "General trainer"}
                        </Text>
                        <Text style={[styles.meta, { color: theme.primary, fontWeight: "600" }]}>
                          {trainer.gymId == null ? "Private trainer · works across gyms" : "Gym-affiliated trainer"}
                        </Text>
                        <Text style={[styles.meta, { color: theme.muted }]}>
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
                      style={styles.viewProfileButton}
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
          {selectedId && trainerPackages === null && !loading && (
            <Text style={{ color: theme.muted, paddingHorizontal: 20 }}>
              Loading trainer packages…
            </Text>
          )}
          {selectedPkgId && (
            <View style={styles.packageSection}>
              <Text style={[styles.packageTitle, { color: theme.foreground }]}>
                Session price
              </Text>
              <Text style={[styles.packageSubtitle, { color: theme.muted }]}>
                Trainer session with{" "}
                {trainers.find((trainer) => trainer.id === selectedId)?.name}.
              </Text>
              <View style={styles.packageList}>
                {trainerPackages &&
                  trainerPackages.length > 0 &&
                  trainerPackages.map((pkg) => {
                    return (
                      <Pressable
                        onPress={() => {
                          setState("Continue");
                          setSelectedPkgId(pkg.id);
                        }}
                        key={pkg.id}
                      >
                        <View
                          style={[
                            styles.packageCard,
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
                                { color: theme.foreground },
                              ]}
                            >
                              {pkg.name}
                            </Text>
                            <Text
                              style={[
                                styles.packageDetail,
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
                              { color: theme.foreground, fontSize: 18 },
                            ]}
                          >
                            {pkg.price}
                            <Text style={{ color: theme.muted, fontSize: 12 }}>
                              {"  "}
                              ETB
                            </Text>
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
              </View>
            </View>
          )}
        </ScrollView>
        <View style={[styles.bottom, { backgroundColor: theme.background, borderTopColor: theme.border }]}>
          <Button
            mode={mode}
            title={randomSelected ? "Match me with a trainer" : state}
            onPress={handleContinue}
            style={styles.button}
            textStyle={{ fontWeight: "500" }}
            disabled={state !== "Continue"}
          />
        </View>
      </View>
    </SafeAreaView>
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
  safe: { flex: 1 },
  screen: { flex: 1, width: "100%", maxWidth: 540, alignSelf: "center" },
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
  progress: { height: 5 },
  progressFill: { width: "55%", height: 5, backgroundColor: "#00D99A" },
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
});
