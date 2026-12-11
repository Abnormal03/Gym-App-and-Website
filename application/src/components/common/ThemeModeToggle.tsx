import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text } from "react-native";
import { colors, type ThemeMode } from "../../constants/colors";

type Props = {
  mode: ThemeMode;
  onChangeMode: (mode: ThemeMode) => void;
  compact?: boolean;
};

export function ThemeModeToggle({
  mode,
  onChangeMode,
  compact = false,
}: Props) {
  const palette = colors[mode];
  const nextMode = mode === "dark" ? "light" : "dark";

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={`Switch to ${nextMode} theme`}
      accessibilityState={{ checked: mode === "dark" }}
      onPress={() => onChangeMode(nextMode)}
      style={[
        styles.toggle,
        compact && styles.compact,
        { backgroundColor: palette.card, borderColor: palette.border },
      ]}
    >
      <MaterialCommunityIcons
        name={mode === "dark" ? "white-balance-sunny" : "weather-night"}
        size={16}
        color={palette.primary}
      />
      {!compact ? (
        <Text style={[styles.label, { color: palette.foreground }]}>
          {mode === "dark" ? "Dark" : "Light"}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  toggle: {
    minHeight: 34,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderRadius: 18,
  },
  compact: {
    width: 40,
    height: 40,
    minHeight: 40,
    paddingHorizontal: 0,
    borderRadius: 20,
  },
  label: { fontSize: 12, fontWeight: "700" },
});
