import { useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../../../../src/hooks/useTheme";
import { Button } from "../../../../src/components/common/Button";
import { ScreenHeader } from "../../../../src/components/common/ScreenHeader";
import { useBookingStore } from "../../../../src/store/booking.store";
import { router } from "expo-router";
import { Feather, Ionicons, MaterialIcons } from "@expo/vector-icons";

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
  const [selected, setSelected] = useState("trainer");

  const gymName = useBookingStore((state) => state.gymName);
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
            <Text style={[styles.sectionTitle, { color: theme.foreground }]}>
              Add professional support
            </Text>
            <Text style={[styles.description, { color: theme.muted }]}>
              Pick who guides your session. You can change this before payment.
            </Text>
          </View>

          <View style={styles.options}>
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
                      {
                        backgroundColor: mode === "dark" ? "#263553" : "#E8EEFF",
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.icon,
                        { color: option.accent },
                      ]}
                    >
                      {option.id === "solo" && (
                        <Feather name="headphones" size={30} />
                      )}
                      {option.id === "trainer" && (
                        <MaterialIcons name="fitness-center" size={30} />
                      )}
                      {option.id === "physio" && (
                        <Ionicons name="fitness" size={30} />
                      )}
                    </Text>
                  </View>
                  <View style={styles.optionCopy}>
                    <Text
                      style={[styles.optionTitle, { color: theme.foreground }]}
                    >
                      {option.title}
                    </Text>
                    <Text style={[styles.optionDescription, { color: theme.muted }]}>
                      {option.description}
                    </Text>
                    <Text
                      style={[
                        styles.badge,
                        {
                          color: option.id === "trainer" ? theme.success : theme.primary,
                          backgroundColor: option.id === "trainer"
                            ? mode === "dark" ? "#173B34" : "#D9F5E7"
                            : mode === "dark" ? "#263553" : "#E8EEFF",
                        },
                      ]}
                    >
                      {option.badge}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.radio,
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
        </ScrollView>

        <View
          style={[
            styles.bottomBar,
            { backgroundColor: theme.background, borderTopColor: theme.border },
          ]}
        >
          <Button
            mode={mode}
            title="Continue"
            onPress={handleSubmit}
            style={[styles.continueButton]}
            textStyle={{ fontWeight: "600" }}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  screen: { flex: 1, width: "100%", maxWidth: 520, alignSelf: "center" },
  content: { paddingBottom: 150 },
  intro: { marginHorizontal: 20, marginTop: 22, marginBottom: 22 },
  sectionTitle: {
    fontSize: 25,
    fontWeight: "700",
    marginBottom: 5,
  },
  description: { fontSize: 15, lineHeight: 21 },
  options: { gap: 12, paddingHorizontal: 20 },
  option: {
    minHeight: 106,
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  pressed: { opacity: 0.82, transform: [{ scale: 0.99 }] },
  optionIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  icon: { fontSize: 25, fontWeight: "700" },
  optionCopy: { flex: 1, gap: 4 },
  optionTitle: { fontSize: 17, fontWeight: "600" },
  optionDescription: { fontSize: 13, lineHeight: 18 },
  badge: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    fontSize: 12,
    fontWeight: "600",
  },
  radio: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: "#DFE5EF",
    justifyContent: "center",
    alignItems: "center",
  },
  check: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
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
  continueButton: { minHeight: 64, borderRadius: 18 },
});
