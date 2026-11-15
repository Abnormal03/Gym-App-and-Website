import { useEffect, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "../../../../src/components/common/Button";
import { ScreenHeader } from "../../../../src/components/common/ScreenHeader";
import { useTheme } from "../../../../src/hooks/useTheme";
import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useBookingStore } from "../../../../src/store/booking.store";
import { useProviders } from "../../../../src/hooks/useProviders";
import { SkeletonCards } from "../../../../src/components/gym/SkeletonLoading";

export default function NutritionAdvisorPage() {
  const { theme, mode } = useTheme();
  const gymName = useBookingStore((state) => state.gymName);
  const gymId = useBookingStore((state) => state.gymId);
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
          error instanceof Error ? error.message : String(error),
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
        error instanceof Error ? error.message : String(error),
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
            <Text style={[styles.title, { color: theme.foreground }]}>Nutrition advisor</Text>
            <Text style={[styles.description, { color: theme.muted }]}>
              Pick an advisor, or let us match you.
            </Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filters}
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
                  <Text style={[styles.filterText, { color: active ? "#FFFFFF" : theme.foreground }]}>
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
            <View style={styles.advisorList}>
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
                <View style={styles.advisorCopy}>
                  <Text style={[styles.advisorName, { color: theme.foreground }]}>Random match</Text>
                  <Text style={[styles.planSubtitle, { color: theme.muted }]}>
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
                      <View style={[styles.avatar, { backgroundColor: mode === "dark" ? "#263553" : "#E8EEFF" }]}>
                        <Text style={[styles.avatarText, { color: theme.primary }]}>{item.name.charAt(0)}</Text>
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
                        style={[
                          styles.advisorName,
                          { color: theme.foreground },
                        ]}
                      >
                        {item.name}
                        {item.verificationStatus === "VERIFIED" ? "  ◆" : ""}
                      </Text>
                      <Text
                        style={[styles.planSubtitle, { color: theme.muted }]}
                      >
                        {item.specialization ?? "Nutrition consultant"}
                      </Text>
                      <Text style={[styles.planSubtitle, { color: theme.muted }]}>
                        ☆ {item.rating.toFixed(2)} · {item.experienceYears === null ? "Experience not listed" : `${item.experienceYears} yrs experience`}
                      </Text>
                    </Pressable>
                    <View style={styles.advisorActions}>
                      <SelectionMark selected={selected} theme={theme} />
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`View ${item.name}'s profile`}
                        hitSlop={8}
                        onPress={() => router.push(`/nutrition-consultant/${item.id}`)}
                        style={styles.profileButton}
                      >
                        <MaterialIcons name="open-in-new" size={18} color={theme.primary} />
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>

        <View style={[styles.bottom, { backgroundColor: theme.background, borderTopColor: theme.border }]}>
          <Button
            mode={mode}
            title={randomSelected ? "Match me with an advisor" : "Add advisor"}
            onPress={handleFinalize}
            disabled={(!advisor && !randomSelected) || loading}
            textStyle={{ fontWeight: "500" }}
            style={styles.finalize}
          />
          <Pressable accessibilityRole="button" onPress={handleSkip}>
            <Text style={[styles.skip, { color: theme.foreground }]}>
              Continue without an advisor
            </Text>
          </Pressable>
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
      {selected ? <MaterialIcons name="check" size={16} color="#FFFFFF" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  screen: { flex: 1, width: "100%", maxWidth: 520, alignSelf: "center" },
  content: { paddingBottom: 180 },
  intro: { marginHorizontal: 20, marginTop: 20, marginBottom: 8 },
  description: { fontSize: 15, lineHeight: 21 },
  filters: { paddingHorizontal: 20, gap: 8, paddingVertical: 14 },
  filter: {
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 9,
    minHeight: 38,
    justifyContent: "center",
  },
  filterText: { fontSize: 13, fontWeight: "500" },
  locationRow: {
    marginHorizontal: 39,
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  locationDot: { width: 10, height: 10, borderRadius: 5 },
  location: {
    fontFamily: "monospace",
    fontSize: 12,
    letterSpacing: 1.1,
    fontWeight: "700",
  },
  title: {
    marginHorizontal: 39,
    marginTop: 23,
    fontSize: 25,
    fontWeight: "700",
  },
  toggle: {
    marginHorizontal: 39,
    padding: 8,
    borderRadius: 15,
    flexDirection: "row",
    gap: 5,
  },
  toggleOption: {
    flex: 1,
    minHeight: 54,
    borderRadius: 9,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  toggleIcon: { fontSize: 24 },
  toggleText: { fontSize: 16, fontWeight: "700" },
  unlockCard: {
    marginHorizontal: 39,
    marginTop: 25,
    minHeight: 88,
    borderRadius: 14,
    padding: 19,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  lockIcon: {
    width: 49,
    height: 49,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  unlockText: { flex: 1, fontSize: 16, lineHeight: 24, fontWeight: "700" },
  instant: { borderRadius: 18, paddingHorizontal: 12, paddingVertical: 10 },
  instantText: {
    color: "#04281E",
    fontFamily: "monospace",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
  },
  advisorList: { gap: 12, marginHorizontal: 20, marginTop: 16 },
  emptyState: { marginHorizontal: 39, marginTop: 24, padding: 16 },
  advisorCard: {
    minHeight: 100,
    borderRadius: 18,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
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
  randomCardUnselected: { borderStyle: "dashed" },
  randomIcon: {
    width: 56,
    height: 56,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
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
  advisorName: { fontSize: 16, fontWeight: "700" },
  plan: {
    minHeight: 94,
    borderRadius: 15,
    padding: 19,
    flexDirection: "row",
    alignItems: "center",
    gap: 15,
  },
  radio: {
    width: 25,
    height: 25,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 6,
    backgroundColor: "#FFFFFF",
  },
  planCopy: { flex: 1, gap: 6 },
  planHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  planTitle: { fontSize: 16, fontWeight: "700" },
  planBadge: {
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    fontFamily: "monospace",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.6,
  },
  planSubtitle: { fontSize: 14 },
  priceBlock: { minWidth: 54, alignItems: "flex-end" },
  price: { fontSize: 24, fontWeight: "800" },
  currency: { fontSize: 14, marginTop: 2 },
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
  finalize: {
    minHeight: 64,
    borderRadius: 18,
  },
  skip: { textAlign: "center", marginTop: 16, fontSize: 15 },
});
