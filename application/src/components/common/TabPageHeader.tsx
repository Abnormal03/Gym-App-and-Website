import { MaterialIcons } from "@expo/vector-icons";
import { useNavigation } from "expo-router";
import { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "../../hooks/useTheme";

type TabPageHeaderProps = {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  rightElement?: ReactNode;
  horizontalPadding?: number;
  bottomSpacing?: number;
};

export function TabPageHeader({ title, subtitle, eyebrow, rightElement, horizontalPadding = 20, bottomSpacing = 0 }: TabPageHeaderProps) {
  const { theme } = useTheme();
  const navigation = useNavigation();

  const openDrawer = () => {
    const parent = navigation.getParent() as unknown as { openDrawer?: () => void } | undefined;
    parent?.openDrawer?.();
  };

  return (
    <View style={[styles.header, { paddingHorizontal: horizontalPadding, marginBottom: bottomSpacing }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open navigation menu"
        onPress={openDrawer}
        style={[styles.menuButton, { backgroundColor: theme.card, borderColor: theme.border }]}
      >
        <MaterialIcons name="menu" size={23} color={theme.foreground} />
      </Pressable>
      <View style={styles.copy}>
        {eyebrow ? <Text style={[styles.eyebrow, { color: theme.muted }]} numberOfLines={1}>{eyebrow}</Text> : null}
        <Text style={[styles.title, { color: theme.foreground }]} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text style={[styles.subtitle, { color: theme.muted }]} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      <View style={styles.right}>{rightElement}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { minHeight: 68, flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 20 },
  menuButton: { width: 44, height: 44, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  copy: { flex: 1, justifyContent: "center", gap: 2, minWidth: 0 },
  eyebrow: { fontSize: 12, lineHeight: 16, fontWeight: "500" },
  title: { fontSize: 20, lineHeight: 24, fontWeight: "700" },
  subtitle: { fontSize: 12, lineHeight: 16 },
  right: { minWidth: 44, alignItems: "flex-end", justifyContent: "center" },
});
