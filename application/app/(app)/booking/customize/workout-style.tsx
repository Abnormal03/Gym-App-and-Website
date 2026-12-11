import { useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useTheme } from "../../../../src/hooks/useTheme";
import { Button } from "../../../../src/components/common/Button";
import { ScreenHeader } from "../../../../src/components/common/ScreenHeader";
import { useBookingStore } from "../../../../src/store/booking.store";
import { router } from "expo-router";
import { Feather, Ionicons, MaterialIcons } from "@expo/vector-icons";
import {
  BookingCustomizeLayout,
  BookingSessionSummary,
  formatBookingCheckIn,
  formatBookingDuration,
  formatBookingPrice,
} from "../../../../src/components/booking/BookingCustomizeLayout";
import { bookingTypography } from "../../../../src/components/booking/bookingTypography";
import { getUserErrorMessage } from "../../../../src/utils/apiError";

type AddOn = {
  id: string;
  title: string;
  description: string;
  badge: string;
  accent: string;
};

const addOns: AddOn[] = [
  {
    id: "trainer",
    title: "Personal trainer",
    description: "1:1 coaching on your session",
    badge: "Most popular",
    accent: "#2E68F4",
  },
  {
    id: "physio",
    title: "Physiotherapist",
    description: "Guided rehab and mobility work",
    badge: "Recovery and mobility",
    accent: "#2854E8",
  },
  {
    id: "solo",
    title: "Self-guided session",
    description: "Train on your own, no add-on",
    badge: "Independent",
    accent: "#2854E8",
  },
];

export default function CustomizeBookingPage() {
  const { theme, mode } = useTheme();
  const { width } = useWindowDimensions();
  const desktop = Platform.OS === "web" && width >= 960;
  const [selected, setSelected] = useState("trainer");

  const gymName = useBookingStore((state) => state.gymName);
  const packageName = useBookingStore((state) => state.packageName);
  const packagePrice = useBookingStore((state) => state.packagePrice);
  const slotStart = useBookingStore((state) => state.slotStart);
  const durationHours = useBookingStore((state) => state.durationHours);
  const bookingType = useBookingStore((state) => state.bookingType);
  const headcount = useBookingStore((state) => state.headcount);
  const clearSupportChoice = useBookingStore(
    (state) => state.clearSupportChoice,
  );

  const handleSubmit = async () => {
    try {
      await clearSupportChoice();
      if (selected === "trainer") {
        router.push("/booking/customize/trainer-list");
      } else if (selected === "physio") {
        router.push("/booking/customize/physiotherapist-list");
      } else {
        router.push("/booking/customize/nutrition-advisor");
      }
    } catch (error) {
      Alert.alert(
        "Unable to update booking choices",
        getUserErrorMessage(error, "Your booking choices could not be saved. Please try again."),
      );
    }
  };

  const continueButton = (
    <Button
      mode={mode}
      title="Continue"
      onPress={handleSubmit}
      style={[
        styles.continueButton,
        !desktop && styles.continueButtonNative,
      ]}
      textStyle={desktop ? bookingTypography.button : { fontSize: 20, fontWeight: "600" }}
    />
  );
  const selectedSupport =
    addOns.find((option) => option.id === selected)?.title ?? "Personal trainer";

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
            { label: "Duration", value: formatBookingDuration(durationHours) },
            {
              label: "Booking type",
              value:
                bookingType === "GROUP"
                  ? `Group · ${headcount} people`
                  : "Individual",
            },
            { label: "Support", value: selectedSupport },
          ]}
          total={formatBookingPrice(packagePrice)}
          action={continueButton}
        />
      }
      nativeFooter={
        <View
          style={[
            styles.bottomBar,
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
            styles.sectionTitle,
            desktop && styles.sectionTitleDesktop,
            { color: theme.foreground },
          ]}
        >
          Add professional support
        </Text>
        <Text
          style={[
            styles.description,
            desktop && styles.descriptionDesktop,
            { color: theme.muted },
          ]}
        >
          Pick who guides your session. You can change this before payment.
        </Text>
      </View>

      <View style={[styles.options, desktop && styles.optionsDesktop]}>
        {addOns.map((option) => {
          const isSelected = selected === option.id;
          return (
            <Pressable
              key={option.id}
              accessibilityRole="radio"
              accessibilityLabel={`${option.title}. ${option.description}`}
              accessibilityState={{ selected: isSelected }}
              onPress={() => setSelected(option.id)}
              style={({ pressed }) => [
                styles.option,
                desktop && styles.optionDesktop,
                {
                  backgroundColor: theme.card,
                  borderColor: isSelected ? theme.primary : theme.border,
                },
                pressed && styles.pressed,
              ]}
            >
              <View
                style={[
                  styles.optionIcon,
                  desktop && styles.optionIconDesktop,
                  {
                    backgroundColor: mode === "dark" ? "#263553" : "#E8EEFF",
                  },
                ]}
              >
                <Text style={[styles.icon, { color: option.accent }]}>
                  {option.id === "solo" && (
                    <Feather name="headphones" size={desktop ? 24 : 30} />
                  )}
                  {option.id === "trainer" && (
                    <MaterialIcons name="fitness-center" size={desktop ? 24 : 30} />
                  )}
                  {option.id === "physio" && (
                    <Ionicons name="fitness" size={desktop ? 24 : 30} />
                  )}
                </Text>
              </View>
              <View
                style={[
                  styles.optionCopy,
                  desktop && styles.optionCopyDesktop,
                ]}
              >
                <Text
                  style={[
                    styles.optionTitle,
                    desktop && styles.optionTitleDesktop,
                    { color: theme.foreground },
                  ]}
                >
                  {option.title}
                </Text>
                <Text
                  style={[
                    styles.optionDescription,
                    desktop && styles.optionDescriptionDesktop,
                    { color: theme.muted },
                  ]}
                >
                  {option.description}
                </Text>
                <Text
                  style={[
                    styles.badge,
                    desktop && styles.badgeDesktop,
                    {
                      color:
                        option.id === "trainer"
                          ? theme.success
                          : theme.primary,
                      backgroundColor:
                        option.id === "trainer"
                          ? mode === "dark"
                            ? "#173B34"
                            : "#D9F5E7"
                          : mode === "dark"
                            ? "#263553"
                            : "#E8EEFF",
                    },
                  ]}
                >
                  {option.badge}
                </Text>
              </View>
              <View
                style={[
                  styles.radio,
                  desktop && styles.radioDesktop,
                  {
                    backgroundColor: isSelected
                      ? theme.primary
                      : "transparent",
                    borderColor: isSelected ? theme.primary : theme.border,
                  },
                ]}
              >
                {isSelected ? <Text style={styles.check}>✓</Text> : null}
              </View>
            </Pressable>
          );
        })}
      </View>

      {desktop ? (
        <View
          style={[
            styles.notice,
            { backgroundColor: theme.soft },
          ]}
        >
          <MaterialIcons
            name="info-outline"
            size={16}
            color={theme.primary}
          />
          <Text style={[styles.noticeText, { color: theme.foreground }]}>
            Next, choose a provider or skip optional support before checkout.
          </Text>
        </View>
      ) : null}
    </BookingCustomizeLayout>
  );
}

const styles = StyleSheet.create({
  intro: { marginHorizontal: 20, marginTop: 22, marginBottom: 22 },
  introDesktop: { marginHorizontal: 0, marginTop: 20, marginBottom: 16 },
  sectionTitle: {
    fontSize: 25,
    fontWeight: "700",
    marginBottom: 5,
  },
  sectionTitleDesktop: { ...bookingTypography.pageTitle },
  description: { fontSize: 15, lineHeight: 21 },
  descriptionDesktop: { ...bookingTypography.body },
  options: { gap: 12, paddingHorizontal: 20 },
  optionsDesktop: {
    flexDirection: "row",
    paddingHorizontal: 0,
    gap: 10,
  },
  option: {
    minHeight: 106,
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  optionDesktop: {
    flex: 1,
    minWidth: 0,
    minHeight: 160,
    padding: 14,
    borderRadius: 14,
    flexDirection: "column",
    alignItems: "stretch",
    gap: 0,
  },
  pressed: { opacity: 0.82, transform: [{ scale: 0.99 }] },
  optionIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  optionIconDesktop: { width: 38, height: 38, borderRadius: 10 },
  optionCopyDesktop: { flex: 0, marginTop: 10, gap: 5 },
  icon: { fontSize: 25, fontWeight: "700" },
  optionCopy: { flex: 1, gap: 4 },
  optionTitle: { fontSize: 17, fontWeight: "600" },
  optionTitleDesktop: { ...bookingTypography.sectionTitle },
  optionDescription: { fontSize: 13, lineHeight: 18 },
  optionDescriptionDesktop: { ...bookingTypography.secondary },
  badge: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    fontSize: 12,
    fontWeight: "600",
  },
  badgeDesktop: { paddingVertical: 4, ...bookingTypography.caption },
  radio: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: "#DFE5EF",
    justifyContent: "center",
    alignItems: "center",
  },
  radioDesktop: { position: "absolute", top: 14, right: 14 },
  check: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
  notice: {
    marginTop: 14,
    minHeight: 42,
    borderRadius: 10,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  noticeText: { flex: 1, ...bookingTypography.secondary },
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 24,
    borderTopWidth: 1,
  },
  continueButton: { minHeight: 38, borderRadius: 9 },
  continueButtonNative: { minHeight: 64, borderRadius: 18 },
});
