import { MaterialIcons } from "@expo/vector-icons";
import { ReactNode } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../../hooks/useTheme";
import { bookingTypography } from "./bookingTypography";

type BookingCustomizeLayoutProps = {
  desktop: boolean;
  header: ReactNode;
  children: ReactNode;
  sidebar: ReactNode;
  nativeFooter: ReactNode;
};

type BookingSessionSummaryProps = {
  gymName?: string | null;
  rows: Array<{ label: string; value: string }>;
  total: string;
  action?: ReactNode;
  secondaryAction?: ReactNode;
};

type BookingProviderAlternativesProps = {
  alternateLabel: string;
  onChooseAlternate: () => void | Promise<void>;
  onContinueSelfGuided: () => void | Promise<void>;
};

export function formatBookingCheckIn(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "—";
  return date.toLocaleString("en-US", {
    timeZone: "Africa/Addis_Ababa",
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function formatBookingDuration(hours: number | null | undefined) {
  if (hours == null || !Number.isFinite(hours)) return "—";
  const wholeHours = Math.floor(hours);
  const minutes = Math.round((hours - wholeHours) * 60);
  if (wholeHours === 0) return `${minutes}m`;
  if (minutes === 0) return `${wholeHours}h`;
  return `${wholeHours}h ${minutes}m`;
}

export function formatBookingPrice(price: number | null | undefined) {
  return price == null || !Number.isFinite(price)
    ? "Set at checkout"
    : `ETB ${price.toFixed(2)}`;
}

export function BookingCustomizeLayout({
  desktop,
  header,
  children,
  sidebar,
  nativeFooter,
}: BookingCustomizeLayoutProps) {
  const { theme } = useTheme();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
      {desktop ? (
        <View style={styles.desktopLayout}>
          <View style={styles.desktopMain}>
            <ScrollView
              contentContainerStyle={styles.desktopContent}
              showsVerticalScrollIndicator={false}
            >
              {children}
            </ScrollView>
          </View>
          <View style={styles.desktopSidebar}>{sidebar}</View>
        </View>
      ) : (
        <View style={styles.screen}>
          <ScrollView
            contentContainerStyle={styles.nativeContent}
            showsVerticalScrollIndicator={false}
          >
            {header}
            {children}
          </ScrollView>
          {nativeFooter}
        </View>
      )}
    </SafeAreaView>
  );
}

export function BookingSessionSummary({
  gymName,
  rows,
  total,
  action,
  secondaryAction,
}: BookingSessionSummaryProps) {
  const { theme } = useTheme();

  return (
    <View
      style={[
        styles.summary,
        { backgroundColor: theme.card, borderColor: theme.border },
      ]}
    >
      <Text style={[styles.summaryTitle, { color: theme.foreground }]}>
        Your session
      </Text>
      {gymName ? (
        <Text style={[styles.summaryGym, { color: theme.muted }]}>
          {gymName}
        </Text>
      ) : null}
      {rows.map((row, index) => (
        <View
          key={`${row.label}-${index}`}
          style={[styles.summaryRow, { borderTopColor: theme.border }]}
        >
          <Text style={[styles.summaryLabel, { color: theme.muted }]}>
            {row.label}
          </Text>
          <Text
            style={[styles.summaryValue, { color: theme.foreground }]}
            numberOfLines={2}
          >
            {row.value}
          </Text>
        </View>
      ))}
      <View style={[styles.totalRow, { borderTopColor: theme.border }]}>
        <Text style={[styles.totalLabel, { color: theme.foreground }]}>
          Total
        </Text>
        <Text style={[styles.totalValue, { color: theme.primary }]}>
          {total}
        </Text>
      </View>
      {action}
      {secondaryAction}
    </View>
  );
}

export function BookingProviderAlternatives({
  alternateLabel,
  onChooseAlternate,
  onContinueSelfGuided,
}: BookingProviderAlternativesProps) {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const alternatives = [
    {
      label: `Choose ${alternateLabel}`,
      description: "Explore the other support option",
      icon: "swap-horiz" as const,
      onPress: onChooseAlternate,
    },
    {
      label: "Continue self-guided",
      description: "Train without a trainer or physiotherapist",
      icon: "headphones" as const,
      onPress: onContinueSelfGuided,
    },
  ];

  return (
    <View
      style={[
        styles.alternatives,
        width < 560 && styles.alternativesNarrow,
      ]}
    >
      {alternatives.map((alternative) => (
        <Pressable
          key={alternative.label}
          accessibilityRole="button"
          onPress={alternative.onPress}
          style={[
            styles.alternative,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <MaterialIcons
            name={alternative.icon}
            size={18}
            color={theme.primary}
          />
          <View style={styles.alternativeCopy}>
            <Text
              style={[styles.alternativeTitle, { color: theme.foreground }]}
            >
              {alternative.label}
            </Text>
            <Text
              style={[styles.alternativeDescription, { color: theme.muted }]}
            >
              {alternative.description}
            </Text>
          </View>
          <MaterialIcons
            name="chevron-right"
            size={18}
            color={theme.muted}
          />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  screen: { flex: 1, width: "100%", maxWidth: 1960, alignSelf: "center" },
  nativeContent: { paddingBottom: 150 },
  desktopLayout: {
    flex: 1,
    width: "86%",
    maxWidth: 960,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingTop: 16,
    flexDirection: "row",
    gap: 22,
  },
  desktopMain: { flex: 1, minWidth: 0 },
  desktopContent: { paddingBottom: 24 },
  alternatives: {
    flexDirection: "row",
    gap: 8,
    marginHorizontal: 20,
    marginBottom: 12,
  },
  alternativesNarrow: { flexDirection: "column" },
  alternative: {
    flex: 1,
    minWidth: 0,
    minHeight: 58,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  alternativeCopy: { flex: 1, minWidth: 0, gap: 2 },
  alternativeTitle: { ...bookingTypography.caption, fontWeight: "700" },
  alternativeDescription: { ...bookingTypography.caption },
  desktopSidebar: {
    width: "32%",
    minWidth: 250,
    maxWidth: 292,
    gap: 12,
  },
  summary: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
  },
  summaryTitle: { ...bookingTypography.sectionTitle },
  summaryGym: { ...bookingTypography.secondary, marginTop: 3, marginBottom: 8 },
  summaryRow: {
    minHeight: 34,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  summaryLabel: { ...bookingTypography.secondary, flexShrink: 0 },
  summaryValue: {
    ...bookingTypography.secondary,
    fontWeight: "600",
    textAlign: "right",
    flexShrink: 1,
  },
  totalRow: {
    minHeight: 42,
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 2,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  totalLabel: { ...bookingTypography.body, fontWeight: "700" },
  totalValue: {
    fontSize: bookingTypography.amount.fontSize,
    lineHeight: bookingTypography.amount.lineHeight,
    fontWeight: "800",
    textAlign: "right",
  },
});
