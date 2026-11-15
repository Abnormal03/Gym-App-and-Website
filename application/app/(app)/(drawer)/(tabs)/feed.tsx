import { StyleSheet, Text, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../../../../src/hooks/useTheme";
import { TabPageHeader } from "../../../../src/components/common/TabPageHeader";

export default function FeedScreen() {
  const { theme } = useTheme();

  return (
    <SafeAreaView edges={["top"]} style={[styles.safe, { backgroundColor: theme.background }]}>
      <View style={styles.content}>
        <TabPageHeader title="Feed" horizontalPadding={0} bottomSpacing={12} />
        <View style={[styles.emptyCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={[styles.iconCircle, { backgroundColor: `${theme.primary}16` }]}>
            <MaterialIcons name="grid-view" size={22} color={theme.primary} />
          </View>
          <Text style={[styles.emptyTitle, { color: theme.foreground }]}>Your community feed is coming soon</Text>
          <Text style={[styles.emptyBody, { color: theme.muted }]}>Updates shared by gyms and trainers will appear here.</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { flex: 1, paddingHorizontal: 20, paddingTop: 0, paddingBottom: 100 },
  emptyCard: { minHeight: 240, alignItems: "center", justifyContent: "center", padding: 24, borderWidth: 1, borderRadius: 16 },
  iconCircle: { width: 48, height: 48, alignItems: "center", justifyContent: "center", borderRadius: 24, marginBottom: 14 },
  emptyTitle: { fontSize: 15, fontWeight: "700", textAlign: "center" },
  emptyBody: { maxWidth: 240, fontSize: 12, lineHeight: 18, textAlign: "center", marginTop: 6 },
});
