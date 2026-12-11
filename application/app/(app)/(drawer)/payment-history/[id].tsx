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
import { useLocalSearchParams, useRouter } from "expo-router";
import { MaterialIcons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { bookingService } from "../../../../src/services/booking.service";
import type { MemberPaymentHistoryEntry } from "../../../../src/types/booking.types";
import { useTheme } from "../../../../src/hooks/useTheme";
import { resolveOrderAmount } from "../../../../src/utils/resolveOrderAmount";
import { MemberAccountShell } from "../../../../src/components/common/MemberAccountShell";
import { getUserErrorMessage } from "../../../../src/utils/apiError";

const TZ = "Africa/Addis_Ababa";
const money = (value: number | string, currency: string) =>
  `${currency} ${Number(value).toLocaleString("en-ET", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const dateTime = (value: string) =>
  new Date(value).toLocaleString("en-US", {
    timeZone: TZ,
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

export default function PaymentDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const desktopWeb = Platform.OS === "web" && width >= 1100;
  const [payment, setPayment] = useState<MemberPaymentHistoryEntry | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (refresh = false) => {
      if (refresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const result = await bookingService.getPaymentHistory();
        setPayment(
          result.payments.find((item) => String(item.id) === String(id)) ??
            null,
        );
        if (!result.payments.some((item) => String(item.id) === String(id)))
          setError("Payment record not found.");
      } catch (requestError) {
        setError(getUserErrorMessage(requestError, "Could not load this payment. Please try again."));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [id],
  );

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  const amount = payment
    ? resolveOrderAmount({
        paymentAmount: payment.amount,
        orderTotal: payment.booking.order?.totalAmount,
        itemAmounts: payment.booking.order?.items.map((item) => item.amount),
      })
    : null;
  const needsManualRefund = Boolean(payment?.booking.order?.needsManualRefund);
  const status = needsManualRefund
    ? "Refund under review"
    :
    payment?.booking.status === "expired" || payment?.status === "expired"
      ? "Expired"
      : payment?.status === "success"
        ? "Paid"
        : payment?.status
          ? payment.status[0].toUpperCase() + payment.status.slice(1)
          : "";
  const events = payment
    ? [
        {
          label: "Booking created",
          date: payment.booking.createdAt,
          icon: "event-note" as const,
        },
        {
          label: "Payment initialized",
          date: payment.createdAt,
          icon: "payments" as const,
        },
        ...(payment.status !== "pending" && payment.updatedAt
          ? [
              {
                label: `Payment ${payment.status === "success" ? "paid" : payment.status}`,
                date: payment.updatedAt,
                icon:
                  payment.status === "success"
                    ? ("check-circle" as const)
                    : payment.status === "refunded"
                      ? ("currency-exchange" as const)
                      : ("error-outline" as const),
              },
            ]
          : []),
        {
          label: "Gym visit",
          date: payment.booking.slotStart,
          icon: "fitness-center" as const,
        },
      ].sort((a, b) => +new Date(a.date) - +new Date(b.date))
    : [];

  return (
    <MemberAccountShell section="payments" title={desktopWeb ? "Payment history" : "Payment details"} subtitle={desktopWeb ? "Your bookings and payments" : undefined}>
    <SafeAreaView
      edges={["top"]}
      style={[styles.safe, { backgroundColor: theme.background }]}
    >
      <View style={[styles.screen, desktopWeb && styles.desktopScreen]}>
        {!desktopWeb ? <View style={styles.header}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Return to payment history"
            onPress={() => router.replace("/payment-history" as any)}
            style={[
              styles.back,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            <MaterialIcons
              name="chevron-left"
              size={28}
              color={theme.foreground}
            />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: theme.foreground }]}>
              Payment Details
            </Text>
            <Text style={[styles.subtitle, { color: theme.muted }]}>
              Your bookings and payment timeline
            </Text>
          </View>
        </View> : null}
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void load(true)}
              tintColor={theme.primary}
            />
          }
        >
          {loading ? (
            <View style={styles.center}>
              <ActivityIndicator color={theme.primary} size="large" />
            </View>
          ) : error || !payment ? (
            <View style={styles.center}>
              <Text style={{ color: theme.muted, textAlign: "center" }}>
                {error ?? "Payment record not found."}
              </Text>
              <TouchableOpacity
                onPress={() => void load()}
                style={[styles.retry, { backgroundColor: theme.primary }]}
              >
                <Text style={{ color: "#FFFFFF", fontWeight: "700" }}>
                  Try again
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View
              style={[
                styles.card,
                { backgroundColor: theme.card, borderColor: theme.border },
              ]}
            >
              <View style={styles.summary}>
                <View
                  style={[
                    styles.gymIcon,
                    { backgroundColor: `${theme.primary}18` },
                  ]}
                >
                  <MaterialIcons
                    name="fitness-center"
                    size={21}
                    color={theme.primary}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.gymName, { color: theme.foreground }]}>
                    {payment.booking.gym.name}
                  </Text>
                  <Text style={[styles.meta, { color: theme.muted }]}>
                    Booking #{payment.bookingId}
                  </Text>
                </View>
                <View
                  style={[
                    styles.badge,
                    {
                      backgroundColor: `${needsManualRefund ? "#B7791F" : payment.status === "success" ? theme.success : theme.primary}1A`,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color:
                        needsManualRefund
                          ? "#8A5A0B"
                          : payment.status === "success"
                          ? theme.success
                          : theme.primary,
                      fontWeight: "700",
                    }}
                  >
                    {status}
                  </Text>
                </View>
              </View>
              <Text style={[styles.amount, { color: theme.foreground }]}>
                {money(amount?.value ?? payment.amount, payment.currency)}
              </Text>
              {amount?.differs ? (
                <Text style={[styles.amountNotice, { color: theme.muted }]}>
                  Payment/order amounts differ. Showing the amount recorded as paid.
                </Text>
              ) : null}
              <Text style={[styles.meta, { color: theme.muted }]}>
                {payment.booking.package?.name ?? "Gym booking"}
              </Text>
              <View
                style={[styles.chargeRows, { borderTopColor: theme.border }]}
              >
                {(payment.booking.order?.items?.length
                  ? payment.booking.order.items
                  : [
                      {
                        id: payment.id,
                        label: `Gym booking · ${payment.booking.package?.name ?? "Membership"}`,
                        amount: payment.amount,
                      },
                    ]
                ).map((item) => (
                  <View key={item.id} style={styles.charge}>
                    <Text style={[styles.chargeLabel, { color: theme.muted }]}>
                      {item.label}
                    </Text>
                    <Text
                      style={[styles.chargeAmount, { color: theme.foreground }]}
                    >
                      {money(item.amount, payment.currency)}
                    </Text>
                  </View>
                ))}
              </View>
              <View style={styles.timelineHeading}>
                <Text
                  style={[styles.timelineTitle, { color: theme.foreground }]}
                >
                  Timeline
                </Text>
                <Text style={[styles.currentStatus, { color: theme.muted }]}>
                  Current status: {status}
                </Text>
              </View>
              {events.map((event, index) => (
                <View key={`${event.label}-${event.date}`} style={styles.event}>
                  <View style={styles.rail}>
                    <View
                      style={[
                        styles.dot,
                        {
                          backgroundColor: `${theme.primary}14`,
                          borderColor: `${theme.primary}66`,
                        },
                      ]}
                    >
                      <MaterialIcons
                        name={event.icon}
                        size={13}
                        color={theme.primary}
                      />
                    </View>
                    {index < events.length - 1 ? (
                      <View
                        style={[styles.line, { backgroundColor: theme.border }]}
                      />
                    ) : null}
                  </View>
                  <View style={{ flex: 1, paddingBottom: 13 }}>
                    <Text
                      style={[styles.eventLabel, { color: theme.foreground }]}
                    >
                      {event.label}
                    </Text>
                    <Text style={[styles.eventDate, { color: theme.muted }]}>
                      {dateTime(event.date)}
                    </Text>
                  </View>
                </View>
              ))}
              {payment.booking.order?.needsManualRefund ? (
                <View
                  style={[
                    styles.refund,
                    { backgroundColor: `${theme.error}12` },
                  ]}
                >
                  <MaterialIcons
                    name="info-outline"
                    size={17}
                    color={theme.error}
                  />
                  <Text style={{ color: theme.error, flex: 1 }}>
                    {payment.booking.order.refundNote ??
                      "Refund under review. This amount is still recorded as paid."}
                  </Text>
                </View>
              ) : null}
            </View>
          )}
        </ScrollView>
      </View>
    </SafeAreaView>
    </MemberAccountShell>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  screen: { flex: 1, width: "100%", maxWidth: 640, alignSelf: "center" },
  desktopScreen: { maxWidth: "100%", alignSelf: "stretch" },
  header: {
    minHeight: 82,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
  },
  back: {
    width: 46,
    height: 46,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 21, fontWeight: "700" },
  subtitle: { fontSize: 13, marginTop: 3 },
  content: { padding: 16, paddingBottom: 36, flexGrow: 1 },
  center: {
    flex: 1,
    minHeight: 320,
    justifyContent: "center",
    alignItems: "center",
    gap: 14,
  },
  retry: { borderRadius: 12, paddingHorizontal: 18, paddingVertical: 11 },
  card: { borderRadius: 20, borderWidth: 1, padding: 16 },
  summary: { flexDirection: "row", alignItems: "center", gap: 10 },
  gymIcon: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  gymName: { fontSize: 15, fontWeight: "700" },
  meta: { fontSize: 12, marginTop: 3 },
  badge: { borderRadius: 20, paddingHorizontal: 12, paddingVertical: 7 },
  amount: { fontSize: 25, fontWeight: "800", marginTop: 18 },
  amountNotice: { fontSize: 11, lineHeight: 16, marginTop: 4 },
  chargeRows: { borderTopWidth: 1, paddingTop: 12, marginTop: 14, gap: 8 },
  charge: { flexDirection: "row", justifyContent: "space-between", gap: 10 },
  chargeLabel: { flex: 1, fontSize: 12 },
  chargeAmount: { fontSize: 12, fontWeight: "600" },
  timelineHeading: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 18,
    marginBottom: 12,
    gap: 8,
  },
  timelineTitle: { fontSize: 15, fontWeight: "700" },
  currentStatus: { fontSize: 10 },
  event: { flexDirection: "row", gap: 10, minHeight: 48 },
  rail: { width: 24, alignItems: "center" },
  dot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },
  line: { position: "absolute", top: 23, bottom: -1, width: 1 },
  eventLabel: { fontSize: 13, fontWeight: "600" },
  eventDate: { fontSize: 12, marginTop: 3 },
  refund: {
    flexDirection: "row",
    gap: 8,
    padding: 10,
    borderRadius: 10,
    marginTop: 8,
  },
});
