import { useEffect, useMemo, useState } from "react";
import type { ComponentProps } from "react";
import {
  Image,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { GymCard, isGymOpenNow, isGymTwentyFourSeven } from "../../../../src/components/gym/GymCard";
import { SkeletonList } from "../../../../src/components/gym/SkeletonLoading";
import { useGyms } from "../../../../src/hooks/useGym";
import { useTheme } from "../../../../src/hooks/useTheme";
import { useAuthStore } from "../../../../src/store/auth.store";
import { TabPageHeader } from "../../../../src/components/common/TabPageHeader";

type FilterChipProps = {
  label: string;
  icon?: ComponentProps<typeof MaterialIcons>["name"];
  selected: boolean;
  disabled?: boolean;
  large?: boolean;
  compact?: boolean;
  onPress: () => void;
};

const MIN_WEB_GYM_CARD_WIDTH = 320;

function FilterChip({ label, icon, selected, disabled, large = false, onPress }: FilterChipProps) {
  const { theme } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.filterChip,
        large && styles.largeFilterChip,
        {
          backgroundColor: selected ? theme.primary : theme.card,
          borderColor: selected ? theme.primary : theme.border,
          opacity: disabled ? 0.65 : 1,
        },
      ]}
    >
      {icon ? (
        <MaterialIcons name={icon} size={large ? 16 : 14} color={selected ? "#FFFFFF" : theme.foreground} />
      ) : null}
      <Text style={[styles.filterLabel, large && styles.largeFilterLabel, { color: selected ? "#FFFFFF" : theme.foreground }]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function HomeScreen() {
  const { theme, isDark } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const isWeb = Platform.OS === "web";
  const isDesktop = Platform.OS === "web" && windowWidth >= 1100;
  const gymGridGap = isDesktop ? 20 : 16;
  const gymGridWidth = Math.max(
    0,
    Math.min(windowWidth, 1960) - (isDesktop ? 64 : 40),
  );
  const gymColumnCount = isWeb
    ? Math.max(
        1,
        Math.floor((gymGridWidth + gymGridGap) / (MIN_WEB_GYM_CARD_WIDTH + gymGridGap)),
      )
    : 1;
  const gymCardWidth =
    (gymGridWidth - gymGridGap * (gymColumnCount - 1)) / gymColumnCount;
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const [search, setSearch] = useState("");
  const [openNowOnly, setOpenNowOnly] = useState(false);
  const [allDayOnly, setAllDayOnly] = useState(false);
  const [showAll, setShowAll] = useState(isDesktop);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);

  useEffect(() => {
    setShowAll(isDesktop);
  }, [isDesktop]);

  const {
    getGyms,
    gyms,
    loading,
    error,
    searchError,
    searchGymByNameAndLocation,
    getGymsNearMe,
    nearMe,
    nearMeLoading,
    nearMeError,
  } = useGyms();

  useEffect(() => {
    void getGyms();
  }, []);

  const firstName = user?.name?.trim().split(/\s+/)[0] || "there";
  const initials = user?.name
    ?.trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("") || "U";

  const visibleGyms = useMemo(() => {
    const filtered = gyms.filter((gym) => {
      if (openNowOnly && !isGymOpenNow(gym)) return false;
      if (allDayOnly && !isGymTwentyFourSeven(gym)) return false;
      return true;
    });
    return showAll ? filtered : filtered.slice(0, 3);
  }, [gyms, openNowOnly, allDayOnly, showAll]);

  const filteredCount = useMemo(
    () => gyms.filter((gym) =>
      (!openNowOnly || isGymOpenNow(gym)) &&
      (!allDayOnly || isGymTwentyFourSeven(gym)),
    ).length,
    [gyms, openNowOnly, allDayOnly],
  );

  const submitSearch = async () => {
    if (!isDesktop) setShowAll(false);
    if (!search.trim()) {
      await getGyms();
      return;
    }
    await searchGymByNameAndLocation(search.trim());
  };

  const toggleNearMe = async () => {
    if (!isDesktop) setShowAll(false);
    if (nearMe) {
      setSearch("");
      await getGyms();
    } else {
      setSearch("");
      await getGymsNearMe();
    }
  };

  const clearFilters = () => {
    setOpenNowOnly(false);
    setAllDayOnly(false);
    setFilterSheetOpen(false);
  };

  return (
    <SafeAreaView edges={["top"]} style={[styles.safe, { backgroundColor: theme.background }]}>
      <View
        style={[
          styles.viewport,
          isWeb && styles.webViewport,
          isDesktop && styles.desktopViewport,
        ]}
      >
        <ScrollView
          contentContainerStyle={[styles.content, isDesktop && styles.desktopContent]}
          refreshControl={
            <RefreshControl
              refreshing={loading || nearMeLoading}
              onRefresh={() => void (nearMe ? getGymsNearMe() : getGyms())}
              tintColor={theme.primary}
            />
          }
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {isDesktop ? (
            <View style={styles.desktopPageHeading}>
              <Text style={[styles.desktopEyebrow, { color: theme.muted }]}>Good day, {firstName}</Text>
              <Text style={[styles.desktopTitle, { color: theme.foreground }]}>Find your gym</Text>
            </View>
          ) : (
            <TabPageHeader
              eyebrow={`Good day, ${firstName}`}
              title="Find your gym"
              horizontalPadding={0}
              bottomSpacing={19}
              rightElement={(
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Open your profile"
                  onPress={() => router.push("/(drawer)/(tabs)/profile")}
                  style={[styles.profileButton, { backgroundColor: `${theme.primary}18` }]}
                >
                  {user?.photoUrl ? <Image source={{ uri: user.photoUrl }} style={styles.profilePhoto} /> : <Text style={[styles.profileInitials, { color: theme.primary }]}>{initials}</Text>}
                </Pressable>
              )}
            />
          )}

          <View style={[styles.searchRow, isDesktop && styles.desktopSearchRow]}>
            <View style={[styles.searchBox, isDesktop && styles.desktopSearchBox, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <MaterialIcons name="search" size={20} color={theme.muted} />
              <TextInput
                accessibilityLabel="Search gyms or areas"
                placeholder="Search gyms or areas"
                placeholderTextColor={theme.muted}
                value={search}
                onChangeText={setSearch}
                onSubmitEditing={() => void submitSearch()}
                returnKeyType="search"
                style={[styles.searchInput, isDesktop && styles.desktopSearchInput, { color: theme.foreground }]}
              />
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open gym filters"
              onPress={() => setFilterSheetOpen(true)}
              style={[styles.filterButton, isDesktop && styles.desktopFilterButton, { backgroundColor: theme.primary }]}
            >
              <MaterialIcons name="tune" size={20} color="#FFFFFF" />
            </Pressable>
          </View>

          <ScrollView
            horizontal
            contentContainerStyle={[styles.quickFilters, isDesktop && styles.desktopQuickFilters]}
            showsHorizontalScrollIndicator={false}
          >
            <FilterChip
              label="Near me"
              icon="place"
              large={isDesktop}
              selected={nearMe}
              disabled={nearMeLoading}
              onPress={() => void toggleNearMe()}
            />
            <FilterChip
              label="Open now"
              large={isDesktop}
              selected={openNowOnly}
              onPress={() => {
                setOpenNowOnly((value) => !value);
                if (!isDesktop) setShowAll(false);
              }}
            />
            <FilterChip
              label="24/7"
              large={isDesktop}
              selected={allDayOnly}
              onPress={() => {
                setAllDayOnly((value) => !value);
                if (!isDesktop) setShowAll(false);
              }}
            />
          </ScrollView>

          {(nearMeError || searchError) ? (
            <Text style={[styles.inlineError, { color: theme.error }]}>
              {nearMeError || searchError}
            </Text>
          ) : null}

          <View style={[styles.sectionHeader, isDesktop && styles.desktopSectionHeader]}>
            <Text style={[styles.sectionTitle, isDesktop && styles.desktopSectionTitle, { color: theme.foreground }]}>Nearby gyms</Text>
            {filteredCount > 3 ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => setShowAll((value) => !value)}
                hitSlop={8}
              >
                <Text style={[styles.seeAll, isDesktop && styles.desktopSeeAll, { color: theme.primary }]}>
                  {showAll ? "Show less" : "See all"}
                </Text>
              </Pressable>
            ) : null}
          </View>

          {loading && gyms.length === 0 ? (
            <SkeletonList theme={theme} />
          ) : visibleGyms.length > 0 ? (
            <View
              style={[
                styles.gymList,
                isWeb && styles.webGymList,
                isDesktop && styles.desktopGymList,
              ]}
            >
              {visibleGyms.map((gym) => (
                <GymCard
                  key={gym.id}
                  gym={gym}
                  theme={theme}
                  isDark={isDark}
                  onPress={() => router.push(`/gym/${gym.id}`)}
                  containerStyle={isWeb ? { width: gymCardWidth } : undefined}
                  wide={isDesktop}
                />
              ))}
            </View>
          ) : error ? (
            <View style={[styles.messageCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <MaterialIcons name="wifi-off" size={24} color={theme.muted} />
              <Text style={[styles.messageTitle, { color: theme.foreground }]}>Couldn’t load gyms</Text>
              <Text style={[styles.messageBody, { color: theme.muted }]}>{error}</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => void getGyms()}
                style={[styles.retryButton, { backgroundColor: theme.primary }]}
              >
                <Text style={styles.retryText}>Try again</Text>
              </Pressable>
            </View>
          ) : (
            <View style={[styles.messageCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <MaterialIcons name="fitness-center" size={24} color={theme.muted} />
              <Text style={[styles.messageTitle, { color: theme.foreground }]}>No gyms found</Text>
              <Text style={[styles.messageBody, { color: theme.muted }]}>Try changing your search or filters.</Text>
              {openNowOnly || allDayOnly ? (
                <Pressable onPress={clearFilters} accessibilityRole="button">
                  <Text style={[styles.clearFilters, { color: theme.primary }]}>Clear filters</Text>
                </Pressable>
              ) : null}
            </View>
          )}

          {error && gyms.length > 0 ? (
            <Text style={[styles.staleDataNote, { color: theme.muted }]}>
              Showing saved gyms. Pull to refresh when you’re back online.
            </Text>
          ) : null}
        </ScrollView>
      </View>

      <Modal
        visible={filterSheetOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setFilterSheetOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setFilterSheetOpen(false)}>
          <Pressable
            onPress={(event) => event.stopPropagation()}
            style={[styles.filterSheet, { backgroundColor: theme.card }]}
          >
            <View style={[styles.sheetHandle, { backgroundColor: theme.border }]} />
            <View style={styles.sheetHeadingRow}>
              <Text style={[styles.sheetTitle, { color: theme.foreground }]}>Filter gyms</Text>
              <Pressable onPress={clearFilters} accessibilityRole="button">
                <Text style={[styles.clearFilters, { color: theme.primary }]}>Clear</Text>
              </Pressable>
            </View>
            <Text style={[styles.sheetHint, { color: theme.muted }]}>Choose one or more quick filters.</Text>
            <View style={styles.sheetOptions}>
              <FilterChip
                label="Open now"
                selected={openNowOnly}
                onPress={() => setOpenNowOnly((value) => !value)}
              />
              <FilterChip
                label="24/7"
                selected={allDayOnly}
                onPress={() => setAllDayOnly((value) => !value)}
              />
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => setFilterSheetOpen(false)}
              style={[styles.doneButton, { backgroundColor: theme.primary }]}
            >
              <Text style={styles.doneText}>Show {filteredCount} gyms</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  viewport: { flex: 1, width: "100%", maxWidth: 640, alignSelf: "center" },
  webViewport: { maxWidth: 1960 },
  desktopViewport: { maxWidth: 1960, paddingHorizontal: 32 },
  content: { paddingHorizontal: 20, paddingTop: 0, paddingBottom: 112 },
  desktopContent: { paddingHorizontal: 0, paddingTop: 28, paddingBottom: 64 },
  desktopPageHeading: { marginBottom: 20 },
  desktopEyebrow: { fontSize: 14, lineHeight: 20, fontWeight: "500" },
  desktopTitle: { fontSize: 34, lineHeight: 42, fontWeight: "800", letterSpacing: -0.6 },
  profileButton: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  profilePhoto: { width: "100%", height: "100%" },
  profileInitials: { fontSize: 16, fontWeight: "700" },
  searchRow: { flexDirection: "row", gap: 10, alignItems: "center" },
  desktopSearchRow: {
    width: "100%",
    maxWidth: 680,
    alignSelf: "flex-start",
    gap: 12,
  },
  searchBox: { flex: 1, height: 48, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 15, borderWidth: 1, borderRadius: 14 },
  desktopSearchBox: { height: 48, paddingHorizontal: 16, gap: 10, borderRadius: 14 },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 0 },
  desktopSearchInput: { fontSize: 15 },
  filterButton: { width: 44, height: 44, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  desktopFilterButton: { width: 48, height: 48, borderRadius: 14 },
  quickFilters: { gap: 8, paddingVertical: 14 },
  desktopQuickFilters: { gap: 10, paddingVertical: 16 },
  filterChip: { minHeight: 40, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 15, borderWidth: 1, borderRadius: 22 },
  largeFilterChip: { minHeight: 38, paddingHorizontal: 16, borderRadius: 20, gap: 6 },
  filterLabel: { fontSize: 14, fontWeight: "600" },
  largeFilterLabel: { fontSize: 14 },
  inlineError: { fontSize: 11, marginTop: 1, marginBottom: 8 },
  sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 5, marginBottom: 12 },
  desktopSectionHeader: { marginTop: 8, marginBottom: 16 },
  sectionTitle: { fontSize: 19, lineHeight: 25, fontWeight: "700" },
  desktopSectionTitle: { fontSize: 20, lineHeight: 28 },
  seeAll: { fontSize: 14, fontWeight: "600" },
  desktopSeeAll: { fontSize: 14 },
  gymList: { gap: 16 },
  webGymList: { flexDirection: "row", flexWrap: "wrap", alignItems: "stretch" },
  desktopGymList: { flexDirection: "row", flexWrap: "wrap", alignItems: "stretch", gap: 20 },
  messageCard: { minHeight: 160, padding: 20, alignItems: "center", justifyContent: "center", borderWidth: 1, borderRadius: 14, gap: 7 },
  messageTitle: { fontSize: 14, fontWeight: "700" },
  messageBody: { fontSize: 11, textAlign: "center" },
  retryButton: { minHeight: 36, paddingHorizontal: 18, alignItems: "center", justifyContent: "center", borderRadius: 18, marginTop: 5 },
  retryText: { color: "#FFFFFF", fontSize: 11, fontWeight: "700" },
  clearFilters: { fontSize: 12, fontWeight: "700", marginTop: 4 },
  staleDataNote: { fontSize: 10, textAlign: "center", paddingTop: 10 },
  modalBackdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(14, 20, 36, 0.42)" },
  filterSheet: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 28, borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  sheetHandle: { alignSelf: "center", width: 38, height: 4, borderRadius: 2, marginBottom: 18 },
  sheetHeadingRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sheetTitle: { fontSize: 17, fontWeight: "800" },
  sheetHint: { fontSize: 12, marginTop: 5 },
  sheetOptions: { flexDirection: "row", gap: 8, marginTop: 18 },
  doneButton: { height: 46, alignItems: "center", justifyContent: "center", borderRadius: 12, marginTop: 22 },
  doneText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
});

export default HomeScreen;
