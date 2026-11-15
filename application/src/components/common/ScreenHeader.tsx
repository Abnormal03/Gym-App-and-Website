import { MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "../../hooks/useTheme";

type ScreenHeaderProps = {
  title: string;
  subtitle?: string;
  onBackPress?: () => void;
  onAccountPress?: () => void;
  fallbackPath?: string;
  hideAccountButton?: boolean;
  boxedBackButton?: boolean;
};

export function ScreenHeader({
  title,
  subtitle,
  onBackPress,
  onAccountPress,
  fallbackPath = "/(drawer)/(tabs)",
  hideAccountButton = false,
  boxedBackButton = false,
}: ScreenHeaderProps) {
  const router = useRouter();
  const { theme } = useTheme();

  return (
    <View
      style={[
        styles.header,
        {
          backgroundColor: theme.background,
          borderBottomColor: theme.border,
          borderBottomWidth: hideAccountButton ? 0 : 1,
        },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Go back"
        onPress={onBackPress ?? (() => {
          if (router.canGoBack()) router.back();
          else router.replace(fallbackPath as any);
        })}
        style={[styles.actionButton, boxedBackButton && styles.boxedBackButton, boxedBackButton && { backgroundColor: theme.card, borderColor: theme.border }]}
      >
        <MaterialIcons
          name={boxedBackButton ? "chevron-left" : "arrow-back-ios"}
          size={boxedBackButton ? 28 : 23}
          color={theme.foreground}
        />
      </Pressable>
      <View style={styles.titleGroup}>
        <Text style={[styles.title, { color: theme.foreground }]}>{title}</Text>
        {subtitle ? (
          <Text style={[styles.subtitle, { color: theme.muted }]} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {hideAccountButton ? (
        <View style={styles.actionButton} />
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open your profile"
          onPress={
            onAccountPress ?? (() => router.push("/(drawer)/(tabs)/profile"))
          }
          style={[
            styles.actionButton,
            styles.accountButton,
            {
              backgroundColor: theme.input,
              borderColor: theme.border,
            },
          ]}
        >
          <MaterialIcons name="person-outline" size={22} color={theme.primary} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    minHeight: 70,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  actionButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  boxedBackButton: { width: 44, height: 44, borderRadius: 16, borderWidth: 1 },
  accountButton: {
    borderRadius: 20,
    borderWidth: 1,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
  },
  titleGroup: { flex: 1, justifyContent: "center", gap: 2 },
  subtitle: { fontSize: 14 },
});
