import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Platform,
  useWindowDimensions,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { MaterialIcons } from "@expo/vector-icons";
import { bookingService } from "../../../src/services/booking.service";
import type { MemberPaymentHistoryEntry } from "../../../src/types/booking.types";
import { useTheme } from "../../../src/hooks/useTheme";
import type { ThemePalette } from "../../../src/constants/colors";
import { resolveOrderAmount } from "../../../src/utils/resolveOrderAmount";
import { SafeAreaView } from "react-native-safe-area-context";
import { MemberAccountShell } from "../../../src/components/common/MemberAccountShell";
import { getUserErrorMessage } from "../../../src/utils/apiError";

type PaymentFilter =
  | "all"
  | "paid"
  | "pending"
  | "failed"
  | "cancelled"
  | "refunded"
  | "expired";
const PAYMENT_FILTERS: Array<{ key: PaymentFilter; label: string }> = [
  { key: "all", label: "All" },
  { key: "paid", label: "Paid" },
  { key: "pending", label: "Pending" },
  { key: "failed", label: "Failed" },
  { key: "cancelled", label: "Cancelled" },
  { key: "refunded", label: "Refunded" },
  { key: "expired", label: "Expired" },
];
const FILTER_HELP: Record<PaymentFilter, string> = {
  all: "Every payment record, regardless of its current status.",
  paid: "Payments confirmed as successful.",
  pending: "Payments started but not yet confirmed as successful or failed.",
  failed: "Payments the provider reported as unsuccessful.",
  cancelled:
    "Bookings cancelled by you or the gym. This is the booking status; a refund may still be pending.",
  refunded:
    "Payments recorded as refunded. Refund timing may depend on the payment provider.",
  expired:
    "Bookings whose payment window expired before payment was completed.",
};

const ADDIS_TIME_ZONE = "Africa/Addis_Ababa";

const formatDateTime = (value: string) =>
  new Date(value).toLocaleString("en-ET", {
    timeZone: ADDIS_TIME_ZONE,
    dateStyle: "medium",
    timeStyle: "short",
  });

const formatMoney = (amount: number | string, currency: string) =>
  `${currency} ${Number(amount).toLocaleString("en-ET", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const statusLabel = (payment: MemberPaymentHistoryEntry) => {
  if (payment.booking.order?.needsManualRefund) return "Refund under review";
  const status = payment.status;
  switch (status) {
    case "success":
      return "Paid";
    case "pending":
      return "Pending";
    case "failed":
      return "Failed";
    case "refunded":
      return "Refunded";
    case "expired":
      return "Expired";
  }
};

export default function PaymentHistoryScreen() {
  const { width } = useWindowDimensions();
  const desktopWeb = Platform.OS === "web" && width >= 1100;
  const router = useRouter();
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const [payments, setPayments] = useState<MemberPaymentHistoryEntry[]>([]);
  const [filter, setFilter] = useState<PaymentFilter>("all");
  const [selectedPaymentId, setSelectedPaymentId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPayments = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const response = await bookingService.getPaymentHistory();
      setPayments(response.payments ?? []);
    } catch (err) {
      setError(getUserErrorMessage(err, "Payment history could not be loaded. Please try again."));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadPayments();
    }, [loadPayments]),
  );

  const filteredPayments = payments.filter((payment) => {
    switch (filter) {
      case "all":
        return true;
      case "paid":
        return payment.status === "success";
      case "pending":
        return payment.status === "pending";
      case "failed":
        return payment.status === "failed";
      case "refunded":
        return payment.status === "refunded";
      case "cancelled":
        return payment.booking.status === "cancelled";
      case "expired":
        return payment.booking.status === "expired" || payment.status === "expired";
    }
  });
  const sortedFilteredPayments = [...filteredPayments].sort(
    (left, right) =>
      new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime(),
  );
  const selectedPayment =
    sortedFilteredPayments.find(
      (payment) => String(payment.id) === selectedPaymentId,
    ) ?? sortedFilteredPayments[0] ?? null;
  const paymentFilters = (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={[styles.filters, desktopWeb && styles.desktopFilters]}
      contentContainerStyle={[
        styles.filterContent,
        desktopWeb && styles.desktopFilterContent,
      ]}
    >
      {(desktopWeb
        ? PAYMENT_FILTERS.filter(({ key }) =>
            ["all", "paid", "pending", "failed"].includes(key),
          )
        : PAYMENT_FILTERS
      ).map((option) => {
        const selected = filter === option.key;
        return (
          <TouchableOpacity
            key={option.key}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => setFilter(option.key)}
            style={[
              styles.filterChip,
              desktopWeb && styles.desktopFilterChip,
              selected && styles.filterChipSelected,
            ]}
          >
            <Text
              style={[
                styles.filterText,
                selected && styles.filterTextSelected,
              ]}
            >
              {option.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
  const desktopPaymentContent = loading ? (
    <View style={styles.centerState}>
      <ActivityIndicator size="large" color={theme.primary} />
      <Text style={styles.stateText}>Loading payments…</Text>
    </View>
  ) : error ? (
    <View style={styles.centerState}>
      <MaterialIcons name="error-outline" size={38} color={theme.error} />
      <Text style={styles.errorText}>{error}</Text>
      <TouchableOpacity onPress={() => loadPayments()} style={styles.retry}>
        <Text style={styles.retryText}>Try again</Text>
      </TouchableOpacity>
    </View>
  ) : payments.length === 0 ? (
    <View style={styles.centerState}>
      <MaterialIcons name="receipt-long" size={42} color={theme.subtle} />
      <Text style={styles.emptyTitle}>No payments yet</Text>
      <Text style={styles.stateText}>
        Completed and pending booking payments will appear here.
      </Text>
    </View>
  ) : (
    <View style={styles.desktopPaymentColumns}>
      <View
        style={[
          styles.desktopPaymentList,
          { backgroundColor: theme.card, borderColor: theme.border },
        ]}
      >
        {paymentFilters}
        {filteredPayments.length === 0 ? (
          <View style={styles.desktopNoResults}>
            <Text style={[styles.emptyTitle, { color: theme.foreground }]}>
              No {filter} payments
            </Text>
            <Text style={[styles.stateText, { color: theme.muted }]}>
              Try another filter to see more payment history.
            </Text>
          </View>
        ) : (
          <ScrollView
            style={styles.desktopPaymentRows}
            contentContainerStyle={styles.desktopPaymentRowsContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => loadPayments(true)}
                tintColor={theme.primary}
              />
            }
          >
            {sortedFilteredPayments.map((payment) => (
              <DesktopPaymentRow
                key={payment.id}
                payment={payment}
                theme={theme}
                selected={String(payment.id) === String(selectedPayment?.id)}
                onPress={() => setSelectedPaymentId(String(payment.id))}
              />
            ))}
          </ScrollView>
        )}
      </View>
      {selectedPayment ? (
        <PaymentDetailsPanel payment={selectedPayment} theme={theme} />
      ) : (
        <View
          style={[
            styles.desktopPaymentDetails,
            styles.desktopNoSelection,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.stateText, { color: theme.muted }]}>
            Select a payment to view its charges and timeline.
          </Text>
        </View>
      )}
    </View>
  );

  return (
    <MemberAccountShell section="payments" title="Payment history" subtitle="Your bookings and payments">
    <SafeAreaView edges={["top"]} style={[styles.screen, desktopWeb && styles.desktopScreen]}>
      {!desktopWeb ? <View style={styles.header}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() =>
            router.canGoBack()
              ? router.back()
              : router.replace("/(drawer)/(tabs)")
          }
          style={styles.backButton}
        >
          <MaterialIcons name="chevron-left" size={28} color={theme.foreground} />
        </TouchableOpacity>
        <View style={styles.headerTitles}>
            <Text style={styles.title}>Payment history</Text>
          <Text style={styles.subtitle}>
            Your bookings and payment timeline
          </Text>
        </View>
      </View> : null}

      {desktopWeb ? (
        <View style={styles.desktopBody}>{desktopPaymentContent}</View>
      ) : (
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadPayments(true)} tintColor={theme.primary} />}
      >
        {!loading && !error && payments.length > 0 ? paymentFilters : null}
        {filter !== "all" ? <Text style={styles.filterHelp}>{FILTER_HELP[filter]}</Text> : null}
        {loading ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color={theme.primary} />
            <Text style={styles.stateText}>Loading payments…</Text>
          </View>
        ) : error ? (
          <View style={styles.centerState}>
            <MaterialIcons name="error-outline" size={38} color={theme.error} />
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity
              onPress={() => loadPayments()}
              style={styles.retry}
            >
              <Text style={styles.retryText}>Try again</Text>
            </TouchableOpacity>
          </View>
        ) : payments.length === 0 ? (
          <View style={styles.centerState}>
            <MaterialIcons name="receipt-long" size={42} color={theme.subtle} />
            <Text style={styles.emptyTitle}>No payments yet</Text>
            <Text style={styles.stateText}>
              Completed and pending booking payments will appear here.
            </Text>
          </View>
        ) : filteredPayments.length === 0 ? (
          <View style={styles.centerState}>
            <MaterialIcons name="filter-list" size={42} color={theme.subtle} />
            <Text style={styles.emptyTitle}>
              No{" "}
              {PAYMENT_FILTERS.find(
                (item) => item.key === filter,
              )?.label.toLowerCase()}{" "}
              payments
            </Text>
            <Text style={styles.stateText}>
              Try another filter to see more payment history.
            </Text>
          </View>
        ) : (
          <>
            {groupByMonth(filteredPayments).map(({ label, entries }) => (
              <View key={label}>
                <Text style={styles.monthLabel}>{label}</Text>
                {entries.map((payment) => (
                  <PaymentCard key={payment.id} payment={payment} theme={theme} onPress={() => router.push(`/payment-history/${payment.id}` as any)} />
                ))}
              </View>
            ))}
            <Text style={styles.listHint}>Tap a payment to see its charges and timeline.</Text>
          </>
        )}
      </ScrollView>
      )}
    </SafeAreaView>
    </MemberAccountShell>
  );
}

function PaymentCard({
  payment,
  theme,
  onPress,
}: {
  payment: MemberPaymentHistoryEntry;
  theme: ThemePalette;
  onPress: () => void;
}) {
  const styles = createStyles(theme);
  return (
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={`View payment for ${payment.booking.gym.name}`} onPress={onPress} style={styles.card}>
      <View style={styles.cardTop}>
        <View style={styles.gymIcon}>
          <MaterialIcons
            name="fitness-center"
            size={21}
            color={theme.primary}
          />
        </View>
        <View style={styles.gymInfo}>
          <Text style={styles.gymName} numberOfLines={2}>{payment.booking.gym.name}</Text>
          <Text style={styles.bookingMeta}>{payment.booking.package?.name ?? "Gym booking"}</Text>
          <Text style={styles.bookingMeta}>Booking #{payment.bookingId} · {new Date(payment.createdAt).toLocaleDateString("en-ET", { timeZone: ADDIS_TIME_ZONE, month: "short", day: "numeric" })}</Text>
        </View>
        <View style={styles.paymentEnd}>
        <Text style={styles.amount}>{formatMoney(resolveOrderAmount({ paymentAmount: payment.amount, orderTotal: payment.booking.order?.totalAmount, itemAmounts: payment.booking.order?.items.map((item) => item.amount) }).value, payment.currency)}</Text>
        <View style={[styles.statusBadge, statusStyle(payment.booking.order?.needsManualRefund ? "review" : payment.booking.status === "expired" || payment.status === "expired" ? "expired" : payment.status, theme)]}>
          <Text
            style={[styles.statusText, statusTextStyle(payment.booking.order?.needsManualRefund ? "review" : payment.booking.status === "expired" || payment.status === "expired" ? "expired" : payment.status, theme)]}
          >
            {payment.booking.order?.needsManualRefund
              ? "Refund under review"
              : payment.booking.status === "expired" || payment.status === "expired"
                ? "Expired"
                : statusLabel(payment)}
          </Text>
        </View>
        </View>
        <MaterialIcons name="chevron-right" size={24} color={theme.muted} />
      </View>
    </TouchableOpacity>
  );
}

function DesktopPaymentRow({
  payment,
  theme,
  selected,
  onPress,
}: {
  payment: MemberPaymentHistoryEntry;
  theme: ThemePalette;
  selected: boolean;
  onPress: () => void;
}) {
  const styles = createStyles(theme);
  const status = payment.booking.order?.needsManualRefund
    ? "review"
    : payment.booking.status === "expired" || payment.status === "expired"
      ? "expired"
      : payment.status;
  const amount = resolveOrderAmount({
    paymentAmount: payment.amount,
    orderTotal: payment.booking.order?.totalAmount,
    itemAmounts: payment.booking.order?.items.map((item) => item.amount),
  }).value;

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`View payment for ${payment.booking.gym.name}`}
      onPress={onPress}
      style={[
        styles.desktopPaymentRow,
        {
          backgroundColor: selected ? `${theme.primary}1A` : theme.card,
          borderBottomColor: theme.border,
        },
      ]}
    >
      <View style={[styles.desktopGymIcon, { backgroundColor: theme.input }]}>
        <MaterialIcons name="fitness-center" size={20} color={theme.muted} />
      </View>
      <View style={styles.desktopPaymentCopy}>
        <Text style={[styles.desktopGymName, { color: theme.foreground }]} numberOfLines={1}>
          {payment.booking.gym.name}
        </Text>
        <Text style={[styles.desktopPaymentMeta, { color: theme.muted }]} numberOfLines={1}>
          {payment.booking.package?.name ?? "Gym booking"}
        </Text>
        <Text style={[styles.desktopPaymentMeta, { color: theme.muted }]} numberOfLines={1}>
          Booking #{payment.bookingId} · {new Date(payment.createdAt).toLocaleDateString("en-ET", { timeZone: ADDIS_TIME_ZONE, month: "short", day: "numeric" })}
        </Text>
      </View>
      <View style={styles.desktopPaymentEnd}>
        <Text style={[styles.desktopAmount, { color: theme.foreground }]}>
          {formatMoney(amount, payment.currency)}
        </Text>
        <View style={[styles.statusBadge, statusStyle(status, theme)]}>
          <Text style={[styles.statusText, statusTextStyle(status, theme)]}>
            {payment.booking.order?.needsManualRefund
              ? "Refund under review"
              : payment.booking.status === "expired" || payment.status === "expired"
                ? "Expired"
                : statusLabel(payment)}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

function PaymentDetailsPanel({
  payment,
  theme,
}: {
  payment: MemberPaymentHistoryEntry;
  theme: ThemePalette;
}) {
  const styles = createStyles(theme);
  const amount = resolveOrderAmount({
    paymentAmount: payment.amount,
    orderTotal: payment.booking.order?.totalAmount,
    itemAmounts: payment.booking.order?.items.map((item) => item.amount),
  });
  const needsManualRefund = Boolean(payment.booking.order?.needsManualRefund);
  const status = needsManualRefund
    ? "review"
    : payment.booking.status === "expired" || payment.status === "expired"
      ? "expired"
      : payment.status;
  const charges = payment.booking.order?.items?.length
    ? payment.booking.order.items
    : [
        {
          id: payment.id,
          label: `Gym booking · ${payment.booking.package?.name ?? "Membership"}`,
          amount: payment.amount,
        },
      ];
  const events = [
    { label: "Booking created", date: payment.booking.createdAt, icon: "event" as const },
    { label: "Payment initialized", date: payment.createdAt, icon: "credit-card" as const },
    ...(payment.status !== "pending" && payment.updatedAt
      ? [{
          label: `Payment ${payment.status === "success" ? "paid" : payment.status}`,
          date: payment.updatedAt,
          icon: payment.status === "success" ? "check" as const : "error-outline" as const,
        }]
      : []),
    { label: "Gym visit", date: payment.booking.slotStart, icon: "fitness-center" as const },
  ].sort((left, right) => new Date(left.date).getTime() - new Date(right.date).getTime());

  return (
    <View style={[styles.desktopPaymentDetails, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View>
      <Text style={[styles.desktopDetailMeta, { color: theme.muted }]}>
        Booking #{payment.bookingId}
      </Text>
      <View style={styles.desktopDetailAmountRow}>
        <Text style={[styles.desktopDetailAmount, { color: theme.foreground }]}>
          {formatMoney(amount.value, payment.currency)}
        </Text>
        <View style={[styles.statusBadge, statusStyle(status, theme)]}>
          <Text style={[styles.statusText, statusTextStyle(status, theme)]}>
            {needsManualRefund
              ? "Refund under review"
              : payment.booking.status === "expired" || payment.status === "expired"
                ? "Expired"
                : statusLabel(payment)}
          </Text>
        </View>
      </View>
      <Text style={[styles.desktopDetailMeta, { color: theme.muted }]}>
        {payment.booking.gym.name} · {payment.booking.package?.name ?? "Gym booking"}
      </Text>
      <View style={[styles.desktopChargeList, { borderTopColor: theme.border, borderBottomColor: theme.border }]}>
        {charges.map((charge) => (
          <View key={charge.id} style={styles.desktopCharge}>
            <Text style={[styles.desktopDetailMeta, { color: theme.muted }]}>
              {charge.label}
            </Text>
            <Text style={[styles.desktopChargeAmount, { color: theme.foreground }]}>
              {formatMoney(charge.amount, payment.currency)}
            </Text>
          </View>
        ))}
      </View>
      <Text style={[styles.desktopTimelineTitle, { color: theme.muted }]}>TIMELINE</Text>
      <View style={styles.desktopTimeline}>
        {events.map((event, index) => (
          <View key={`${event.label}-${event.date}`} style={styles.desktopEvent}>
            <View style={styles.desktopEventRail}>
              <View style={[styles.desktopEventIcon, { backgroundColor: `${theme.primary}1A` }]}>
                <MaterialIcons name={event.icon} size={18} color={theme.primary} />
              </View>
              {index < events.length - 1 ? (
                <View style={[styles.desktopEventLine, { backgroundColor: theme.border }]} />
              ) : null}
            </View>
            <View style={styles.desktopEventCopy}>
              <Text style={[styles.desktopEventLabel, { color: theme.foreground }]}>
                {event.label}
              </Text>
              <Text style={[styles.desktopEventDate, { color: theme.muted }]}>
                {formatDateTime(event.date)}
              </Text>
            </View>
          </View>
        ))}
      </View>
      {needsManualRefund ? (
        <Text style={[styles.desktopRefundNotice, { color: theme.error }]}>
          {payment.booking.order?.refundNote ?? "Refund under review. This amount is still recorded as paid."}
        </Text>
      ) : null}
      </View>
    </View>
  );
}

function groupByMonth(payments: MemberPaymentHistoryEntry[]) {
  const groups = new Map<string, MemberPaymentHistoryEntry[]>();
  for (const payment of [...payments].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))) {
    const label = new Date(payment.createdAt).toLocaleDateString("en-US", { timeZone: ADDIS_TIME_ZONE, month: "long", year: "numeric" }).toUpperCase();
    groups.set(label, [...(groups.get(label) ?? []), payment]);
  }
  return [...groups].map(([label, entries]) => ({ label, entries }));
}

const statusStyle = (
  status: MemberPaymentHistoryEntry["status"] | "review",
  theme: ThemePalette,
) => ({
  backgroundColor:
    status === "review"
      ? "#FEF3C7"
      : status === "success" || status === "refunded"
      ? theme.success + "1A"
      : status === "pending" || status === "expired"
        ? theme.primary + "1A"
        : theme.error + "1A",
});

const statusTextStyle = (
  status: MemberPaymentHistoryEntry["status"] | "review",
  theme: ThemePalette,
) => ({
  color:
    status === "review"
      ? "#8A5A0B"
      : status === "success" || status === "refunded"
      ? theme.success
      : status === "pending" || status === "expired"
        ? theme.primary
        : theme.error,
});

const createStyles = (theme: ThemePalette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: theme.background, width: "100%", maxWidth: 640, alignSelf: "center" },
    desktopScreen: { maxWidth: "100%", alignSelf: "stretch" },
    desktopBody: { flex: 1, minHeight: 0 },
    header: {
      flexDirection: "row",
      alignItems: "center",
      minHeight: 82, paddingHorizontal: 20, paddingVertical: 12, gap: 12,
    },
    backButton: {
      width: 46,
      height: 46,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.card,
      borderWidth: 1,
      borderColor: theme.border,
    },
    headerTitles: { flex: 1 },
    title: { color: theme.foreground, fontSize: 22, fontWeight: "700" },
    subtitle: { color: theme.muted, fontSize: 13, marginTop: 3 },
    content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 36, flexGrow: 1 },
    desktopContent: { flexGrow: 1, paddingHorizontal: 0, paddingTop: 0, paddingBottom: 24 },
    filters: { flexGrow: 0, marginBottom: 12, marginHorizontal: -20 },
    filterContent: { paddingHorizontal: 20, gap: 8 },
    desktopFilters: { marginHorizontal: 0, marginBottom: 0, paddingVertical: 18 },
    desktopFilterContent: { paddingHorizontal: 18, gap: 8 },
    desktopFilterChip: { paddingHorizontal: 17, paddingVertical: 9, borderRadius: 22 },
    filterChip: {
      borderRadius: 24,
      paddingHorizontal: 19,
      paddingVertical: 13,
      backgroundColor: theme.card,
      borderWidth: 1,
      borderColor: theme.border,
    },
    filterChipSelected: {
      backgroundColor: theme.primary,
      borderColor: theme.primary,
    },
    filterText: { color: theme.muted, fontSize: 14, fontWeight: "600" },
    filterTextSelected: { color: "#FFFFFF" },
    monthLabel: { color: theme.muted, fontSize: 13, fontWeight: "700", letterSpacing: 1, marginTop: 17, marginBottom: 12 },
    listHint: { color: theme.muted, fontSize: 14, textAlign: "center", marginTop: 24, marginBottom: 10 },
    filterHelp: {
      color: theme.muted,
      fontSize: 12,
      lineHeight: 17,
      marginTop: -7,
      marginBottom: 15,
    },
    centerState: {
      flex: 1,
      minHeight: 280,
      alignItems: "center",
      justifyContent: "center",
      padding: 24,
      gap: 12,
    },
    stateText: {
      color: theme.muted,
      fontSize: 14,
      textAlign: "center",
      lineHeight: 20,
    },
    errorText: { color: theme.error, fontSize: 14, textAlign: "center" },
    emptyTitle: { color: theme.foreground, fontSize: 18, fontWeight: "700" },
    retry: {
      marginTop: 6,
      paddingHorizontal: 18,
      paddingVertical: 10,
      borderRadius: 12,
      backgroundColor: theme.primary,
    },
    retryText: { color: theme.foreground, fontWeight: "700" },
    card: {
      borderRadius: 22,
      backgroundColor: theme.card,
      borderColor: theme.border,
      borderWidth: 1,
      padding: 18,
      marginBottom: 0,
    },
    cardTop: { flexDirection: "row", alignItems: "center", gap: 10 },
    gymIcon: {
      width: 72,
      height: 72,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.primary + "1A",
    },
    gymInfo: { flex: 1 },
    gymName: { color: theme.foreground, fontSize: 19, fontWeight: "600" },
    bookingMeta: { color: theme.muted, fontSize: 15, marginTop: 3 },
    paymentEnd: { alignItems: "flex-end", gap: 8 },
    statusBadge: {
      borderRadius: 20,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    statusText: { fontSize: 12, fontWeight: "700" },
    amount: {
      color: theme.foreground,
      fontSize: 17,
      fontWeight: "700",
      marginTop: 0,
    },
    packageName: { color: theme.muted, fontSize: 14, marginTop: 3 },
    items: {
      marginTop: 13,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: theme.border,
      gap: 8,
    },
    itemRow: { flexDirection: "row", justifyContent: "space-between", gap: 10 },
    itemLabel: { color: theme.muted, flex: 1, fontSize: 13 },
    itemAmount: { color: theme.foreground, fontSize: 13, fontWeight: "600" },
    timelineHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 18,
      marginBottom: 12,
      gap: 8,
    },
    timelineTitle: { color: theme.foreground, fontSize: 15, fontWeight: "700" },
    timelineStatus: {
      color: theme.muted,
      fontSize: 11,
      flexShrink: 1,
      textAlign: "right",
    },
    timeline: { paddingLeft: 1 },
    eventRow: { flexDirection: "row", minHeight: 52, gap: 11 },
    eventRail: { width: 24, alignItems: "center" },
    eventDot: {
      width: 24,
      height: 24,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.primary + "66",
      backgroundColor: theme.primary + "14",
      alignItems: "center",
      justifyContent: "center",
      zIndex: 1,
    },
    eventLine: {
      position: "absolute",
      top: 23,
      bottom: -1,
      width: 1,
      backgroundColor: theme.border,
    },
    eventTextBlock: { flex: 1, paddingBottom: 13 },
    eventLabel: { color: theme.foreground, fontSize: 13, fontWeight: "600" },
    eventDate: { color: theme.muted, fontSize: 12, marginTop: 3 },
    refundNotice: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 8,
      padding: 10,
      borderRadius: 10,
      backgroundColor: theme.error + "12",
      marginTop: 7,
    },
    refundText: { color: theme.error, fontSize: 12, flex: 1, lineHeight: 17 },
    desktopPaymentColumns: {
      flex: 1,
      minHeight: 0,
      flexDirection: "row",
      alignItems: "stretch",
      gap: 24,
    },
    desktopPaymentList: {
      flex: 0.9,
      minWidth: 0,
      minHeight: 0,
      alignSelf: "stretch",
      borderWidth: 1,
      borderRadius: 18,
      overflow: "hidden",
    },
    desktopPaymentRows: { flex: 1, minHeight: 0 },
    desktopPaymentRowsContent: { flexGrow: 1 },
    desktopPaymentRow: {
      minHeight: 108,
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      paddingHorizontal: 18,
      paddingVertical: 16,
      borderBottomWidth: 1,
    },
    desktopGymIcon: {
      width: 64,
      height: 64,
      borderRadius: 17,
      alignItems: "center",
      justifyContent: "center",
    },
    desktopPaymentCopy: { flex: 1, minWidth: 0, gap: 3 },
    desktopGymName: { fontSize: 16, fontWeight: "700" },
    desktopPaymentMeta: { fontSize: 14, lineHeight: 20 },
    desktopPaymentEnd: { alignItems: "flex-end", gap: 8 },
    desktopAmount: { fontSize: 16, fontWeight: "700" },
    desktopPaymentDetails: {
      flex: 1,
      minWidth: 0,
      alignSelf: "flex-start",
      borderWidth: 1,
      borderRadius: 18,
      padding: 20,
    },
    desktopNoResults: { padding: 24, gap: 8 },
    desktopNoSelection: {
      minHeight: 300,
      alignItems: "center",
      justifyContent: "center",
      padding: 28,
    },
    desktopDetailMeta: { fontSize: 14, lineHeight: 20 },
    desktopDetailAmountRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
      marginTop: 2,
    },
    desktopDetailAmount: { fontSize: 30, lineHeight: 36, fontWeight: "800" },
    desktopChargeList: {
      marginTop: 16,
      borderTopWidth: 1,
      borderBottomWidth: 1,
      paddingVertical: 10,
      gap: 8,
    },
    desktopCharge: {
      minHeight: 48,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    desktopChargeAmount: { fontSize: 16, fontWeight: "700" },
    desktopTimelineTitle: {
      fontSize: 14,
      fontWeight: "700",
      letterSpacing: 0.5,
      marginTop: 16,
      marginBottom: 8,
    },
    desktopTimeline: { gap: 0 },
    desktopEvent: { flexDirection: "row", minHeight: 54, gap: 10 },
    desktopEventRail: { width: 34, alignItems: "center" },
    desktopEventIcon: {
      width: 34,
      height: 34,
      borderRadius: 17,
      alignItems: "center",
      justifyContent: "center",
      zIndex: 1,
    },
    desktopEventLine: {
      position: "absolute",
      top: 32,
      bottom: -1,
      width: 2,
    },
    desktopEventCopy: { flex: 1, paddingTop: 1, paddingBottom: 6 },
    desktopEventLabel: { fontSize: 14, lineHeight: 19, fontWeight: "700" },
    desktopEventDate: { fontSize: 12, lineHeight: 17, marginTop: 1 },
    desktopRefundNotice: { fontSize: 14, lineHeight: 20, marginTop: 8 },
  });
