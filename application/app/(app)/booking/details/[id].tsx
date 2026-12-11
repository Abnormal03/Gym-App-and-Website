import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  Pressable,
  View,
  useWindowDimensions,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { MaterialIcons } from "@expo/vector-icons";
import { ScreenHeader } from "../../../../src/components/common/ScreenHeader";
import { BookingDetailSkeleton } from "../../../../src/components/gym/SkeletonLoading";
import { MemberPassQr } from "../../../../src/components/common/MemberPassQr";
import { useTheme } from "../../../../src/hooks/useTheme";
import { bookingService } from "../../../../src/services/booking.service";
import { usesWebCookieSession } from "../../../../src/services/localBaseUrl";
import type { MyBooking } from "../../../../src/types/booking.types";
import type { ThemePalette } from "../../../../src/constants/colors";
import { resolveOrderAmount } from "../../../../src/utils/resolveOrderAmount";
import { useBookingStore } from "../../../../src/store/booking.store";
import { bookingTypography } from "../../../../src/components/booking/bookingTypography";
import { getUserErrorMessage } from "../../../../src/utils/apiError";

const statusLabels: Record<MyBooking["status"], string> = {
  pending: "Payment pending",
  confirmed: "Confirmed",
  checked_in: "Checked in",
  cancelled: "Cancelled",
  expired: "Expired",
  payment_failed: "Payment failed",
};

export default function BookingDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const desktopWeb = Platform.OS === "web" && width >= 1100;
  const [booking, setBooking] = useState<MyBooking | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [paying, setPaying] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const savePendingBooking = useBookingStore((state) => state.savePendingBooking);
  const bookingId = Number(id);

  const loadBooking = useCallback(async () => {
    if (!Number.isSafeInteger(bookingId) || bookingId < 1) {
      setError("This booking link is invalid.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const result = await bookingService.getMemberBookings();
      const found = result.bookings.find((item) => item.id === bookingId);
      if (!found) {
        setError("This booking could not be found in your bookings.");
        setBooking(null);
        return;
      }
      setBooking(found);
    } catch (err) {
      setError(getUserErrorMessage(err, "Booking details could not be loaded. Please try again."));
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    void loadBooking();
  }, [loadBooking]);

  const addOnItems =
    booking?.order?.items.filter((item) => item.type !== "GYM_BOOKING") ?? [];
  const orderAmount = booking?.order
    ? resolveOrderAmount({
        paymentAmount: booking.payment?.amount,
        orderTotal: booking.order.totalAmount,
        itemAmounts: booking.order.items.map((item) => item.amount),
      })
    : null;

  const canCancelBooking =
    booking &&
    (["pending", "payment_failed", "confirmed"].includes(booking.status)) &&
    (booking.checkInCount ?? 0) === 0 &&
    new Date(booking.slotStart).getTime() > Date.now();

  const canPayBooking =
    booking &&
    ["pending", "payment_failed"].includes(booking.status) &&
    new Date(booking.slotStart).getTime() > Date.now();
  const qrAvailabilityText = booking
    ? booking.status === "confirmed"
      ? `Available 30 minutes before your booking, from ${formatDateTime(new Date(new Date(booking.slotStart).getTime() - 30 * 60_000).toISOString())}`
      : qrUnavailableMessage(booking.status)
    : "";

  const payNow = async () => {
    if (!booking || paying) return;
    setPaying(true);
    try {
      const payment = await bookingService.initializePayment(
        booking.id,
        Platform.OS !== "web",
        usesWebCookieSession,
      );
      const expiryBase = booking.order?.createdAt ?? booking.createdAt;
      const expiresAt = new Date(
        new Date(expiryBase).getTime() + 30 * 60_000,
      );
      await savePendingBooking({
        bookingId: booking.id,
        txRef: payment.txRef,
        checkoutUrl: payment.checkoutUrl,
        expiresAt: Number.isFinite(expiresAt.getTime())
          ? expiresAt.toISOString()
          : new Date(Date.now() + 30 * 60_000).toISOString(),
        gymName: booking.gym.name,
        packageName: booking.package?.name ?? booking.packageName ?? "Gym booking",
        packagePrice: Number(booking.package?.price ?? 0),
        totalAmount: Number(payment.payment.amount),
        slotStart: booking.slotStart,
        slotEnd: booking.slotEnd,
        bookingType: booking.bookingType ?? "SINGLE",
        headcount: booking.headcount ?? 1,
        gymId: booking.gymId,
        packageId: booking.packageId ?? undefined,
      });

      if (Platform.OS === "web") {
        window.location.assign(payment.checkoutUrl);
      } else {
        await Linking.openURL(payment.checkoutUrl);
      }
    } catch (err) {
      showNotice(
        "Payment unavailable",
        getUserErrorMessage(err, "Payment could not be initialized. Please try again."),
      );
    } finally {
      setPaying(false);
    }
  };

  const cancelBooking = () => {
    if (!booking || cancelling) return;

    const performCancel = async () => {
      setCancelling(true);
      try {
        await bookingService.cancel(booking.id);
        showNotice(
          "Booking cancelled",
          "Your booking was cancelled. If it was paid, the refund will be reviewed manually.",
        );
        await loadBooking();
      } catch (err) {
        showNotice(
          "Unable to cancel booking",
          getUserErrorMessage(err, "Your booking could not be cancelled. Please try again."),
        );
      } finally {
        setCancelling(false);
      }
    };

    if (Platform.OS === "web") {
      if (window.confirm("Are you sure you want to cancel this booking?")) {
        void performCancel();
      }
      return;
    }

    Alert.alert(
      "Cancel booking?",
      "Are you sure you want to cancel this booking?",
      [
        { text: "Keep booking", style: "cancel" },
        {
          text: "Cancel booking",
          style: "destructive",
          onPress: () => void performCancel(),
        },
      ],
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          desktopWeb && styles.desktopContent,
        ]}
        showsVerticalScrollIndicator={false}
      >
        {desktopWeb ? (
          <View style={styles.desktopHeading}>
            <Pressable
              accessibilityRole="link"
              onPress={() => router.replace("/(drawer)/(tabs)/bookings")}
              style={styles.desktopBreadcrumb}
            >
              <MaterialIcons name="chevron-left" size={20} color={theme.muted} />
              <Text style={[styles.desktopBreadcrumbText, { color: theme.muted }]}>
                Bookings
              </Text>
            </Pressable>
            <Text style={[styles.desktopPageTitle, { color: theme.foreground }]}>
              Booking details
            </Text>
          </View>
        ) : (
          <ScreenHeader
            title="Booking details"
            hideAccountButton
            boxedBackButton
            onBackPress={() => {
              router.replace("/(drawer)/(tabs)/bookings");
            }}
          />
        )}
        {loading ? (
          <BookingDetailSkeleton theme={theme} />
        ) : error ? (
          <View style={styles.state}>
            <Text style={[styles.message, { color: theme.error }]}>
              {error}
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => void loadBooking()}
              style={[styles.action, { backgroundColor: theme.primary }]}
            >
              <Text style={styles.actionText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : booking ? (
          <>
            <View style={desktopWeb && styles.desktopCardsGrid}>
              <View
                style={[
                  styles.card,
                  desktopWeb && styles.desktopBookingCard,
                  { backgroundColor: theme.card, borderColor: theme.border },
                ]}
              >
                <View
                  style={[
                    styles.gymHeader,
                    desktopWeb && styles.desktopGymHeader,
                    desktopWeb && { borderBottomColor: theme.border },
                  ]}
                >
                  <View style={[
                    styles.gymIcon,
                    desktopWeb && styles.desktopGymIcon,
                    { backgroundColor: theme.input },
                  ]}>
                    <MaterialIcons name="fitness-center" size={desktopWeb ? 21 : 30} color={theme.muted} />
                  </View>
                  <View style={styles.gymDetails}>
                    <Text style={[
                      styles.gymName,
                      desktopWeb && styles.desktopGymName,
                      { color: theme.foreground },
                    ]}>
                      {booking.gym.name}
                    </Text>
                    <View style={styles.location}>
                      <MaterialIcons name="place" size={desktopWeb ? 14 : 17} color={theme.muted} />
                      <Text
                        style={[
                          styles.muted,
                          desktopWeb && styles.desktopLocation,
                          { color: theme.muted },
                        ]}
                        numberOfLines={1}
                      >
                        {booking.gym.address}
                      </Text>
                    </View>
                  </View>
                  <View style={[
                    styles.statusBadge,
                    desktopWeb && styles.desktopStatusBadge,
                    { backgroundColor: statusColor(booking.status).background },
                  ]}>
                    <Text style={[
                      styles.statusText,
                      desktopWeb && styles.desktopStatusText,
                      { color: statusColor(booking.status).text },
                    ]}>
                      {statusLabels[booking.status] ?? booking.status}
                    </Text>
                  </View>
                </View>
                <DetailRow
                  label="Package"
                  value={booking.package?.name ?? booking.packageName ?? "—"}
                  theme={theme}
                  desktop={desktopWeb}
                />
                {booking.package && (
                  <>
                    <DetailRow
                      label="Package type"
                      value={booking.package.type}
                      theme={theme}
                      desktop={desktopWeb}
                    />
                    <DetailRow
                      label="Package price"
                      value={formatEtb(booking.package.price)}
                      theme={theme}
                      desktop={desktopWeb}
                    />
                  </>
                )}
                <DetailRow
                  label="Date"
                  value={formatDate(booking.slotStart)}
                  theme={theme}
                  desktop={desktopWeb}
                />
                <DetailRow
                  label="Time"
                  value={`${formatTime(booking.slotStart)} – ${formatTime(booking.slotEnd)}`}
                  theme={theme}
                  desktop={desktopWeb}
                />
                <DetailRow
                  label="Members"
                  value={booking.headcount?.toString() || "1"}
                  theme={theme}
                  desktop={desktopWeb}
                />
                <DetailRow
                  label="Booking ID"
                  value={String(booking.id)}
                  theme={theme}
                  desktop={desktopWeb}
                />
              </View>

              <View
                style={[
                  styles.card,
                  desktopWeb && styles.desktopAddOnCard,
                  { backgroundColor: theme.card, borderColor: theme.border },
                ]}
              >
                <Text style={[
                  styles.sectionTitle,
                  desktopWeb && styles.desktopSectionTitle,
                  { color: desktopWeb ? theme.muted : theme.foreground },
                ]}>
                  {desktopWeb ? "BOOKED ADD-ON" : "Booked add-ons"}
                </Text>
                {booking.sessions?.length
                  ? booking.sessions.map((session) => (
                      <View key={`session-${session.id}`} style={styles.addOn}>
                        <Text
                          style={[styles.addOnTitle, { color: theme.foreground }]}
                        >
                          {session.providerName ??
                            session.provider?.name ??
                            "Provider session"}
                        </Text>
                        <Text style={[styles.muted, desktopWeb && styles.desktopLocation, { color: theme.muted }]}>
                          {formatDate(session.startsAt)} ·{" "}
                          {formatTime(session.startsAt)} –{" "}
                          {formatTime(session.endsAt)}
                        </Text>
                        <Text style={[styles.muted, desktopWeb && styles.desktopLocation, { color: theme.muted }]}>
                          {formatStatus(session.status)}
                        </Text>
                      </View>
                    ))
                  : null}
                {booking.consultation?.map((consultation, index) => (
                  <View key={`consultation-${index}`} style={styles.addOn}>
                    <Text
                      style={[styles.addOnTitle, desktopWeb && styles.desktopAddOnTitle, { color: theme.foreground }]}
                    >
                      Nutrition consultation
                    </Text>
                    <Text style={[styles.muted, desktopWeb && styles.desktopLocation, { color: theme.muted }]}>
                      {consultation.consultant?.name ??
                        "Consultant assignment pending"}
                    </Text>
                    <Text style={[styles.muted, desktopWeb && styles.desktopLocation, { color: theme.muted }]}>
                      {formatStatus(consultation.status)}
                    </Text>
                  </View>
                ))}
                {!booking.sessions?.length && !booking.consultation?.length ? (
                  <Text style={[styles.muted, desktopWeb && styles.desktopLocation, { color: theme.muted }]}>
                    No provider or nutrition add-ons were included in this
                    booking.
                  </Text>
                ) : null}
                {addOnItems.length ? (
                  <>
                    <View
                      style={[styles.divider, { backgroundColor: theme.border }]}
                    />
                    {addOnItems.map((item) => (
                      <DetailRow
                        key={`order-item-${item.id}`}
                        label={item.label}
                        value={formatEtb(item.amount)}
                        theme={theme}
                        desktop={desktopWeb}
                      />
                    ))}
                  </>
                ) : null}
                {booking.order ? (
                  <DetailRow
                    label={booking.payment?.status === "success" || booking.payment?.status === "refunded" ? "Amount paid" : "Order total"}
                    value={formatEtb(orderAmount?.value ?? booking.order.totalAmount)}
                    theme={theme}
                    desktop={desktopWeb}
                    highlight={desktopWeb}
                  />
                ) : null}
                {booking.order?.needsManualRefund ? (
                  <View style={[styles.refundReviewNotice, { backgroundColor: `${theme.error}12`, borderColor: `${theme.error}35` }]}>
                    <MaterialIcons name="info-outline" size={18} color={theme.error} />
                    <Text style={{ color: theme.error, flex: 1, lineHeight: 19 }}>
                      {booking.order.refundNote ?? "Refund under review. The amount shown is the amount recorded as paid."}
                    </Text>
                  </View>
                ) : null}
                {orderAmount?.differs ? (
                  <Text style={[styles.amountMismatch, { color: theme.muted }]}>
                    The payment, order total, and charge items do not match. The displayed amount uses the recorded payment.
                  </Text>
                ) : null}
              </View>

              {desktopWeb ? (
                <View style={[
                  styles.desktopQrCard,
                  { backgroundColor: theme.card, borderColor: theme.border },
                ]}>
                  {booking.status === "confirmed" ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Show check-in QR code"
                      onPress={() => setShowQr(true)}
                      style={styles.desktopQrPrompt}
                    >
                      <View style={[styles.desktopQrIcon, { backgroundColor: `${theme.primary}18` }]}>
                        <MaterialIcons name="lock-outline" size={21} color={theme.primary} />
                      </View>
                      <Text style={[styles.qrTitle, styles.desktopQrTitle, { color: theme.foreground }]}>
                        Check-in QR code
                      </Text>
                      <Text style={[styles.muted, styles.desktopQrDescription, { color: theme.muted }]}>
                        {qrAvailabilityText}
                      </Text>
                    </Pressable>
                  ) : (
                    <View style={styles.desktopQrPrompt}>
                      <View style={[styles.desktopQrIcon, { backgroundColor: `${theme.primary}18` }]}>
                        <MaterialIcons
                          name={booking.status === "pending" ? "schedule" : "lock-outline"}
                          size={21}
                          color={theme.primary}
                        />
                      </View>
                      <Text style={[styles.qrTitle, styles.desktopQrTitle, { color: theme.foreground }]}>
                        Check-in QR code
                      </Text>
                      <Text style={[styles.muted, styles.desktopQrDescription, { color: theme.muted }]}>
                        {qrAvailabilityText}
                      </Text>
                    </View>
                  )}
                  {canPayBooking || canCancelBooking ? (
                    <View style={[styles.desktopActionDivider, { backgroundColor: theme.border }]} />
                  ) : null}
                  {canPayBooking ? (
                    <TouchableOpacity
                      accessibilityRole="button"
                      disabled={paying}
                      onPress={() => void payNow()}
                      style={[
                        styles.desktopInlineAction,
                        { backgroundColor: theme.primary, opacity: paying ? 0.6 : 1 },
                      ]}
                    >
                      <Text style={styles.desktopPayActionText}>
                        {paying ? "Preparing payment..." : "Pay now"}
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                  {canCancelBooking ? (
                    <TouchableOpacity
                      accessibilityRole="button"
                      disabled={cancelling}
                      onPress={cancelBooking}
                      style={[
                        styles.desktopInlineAction,
                        {
                          backgroundColor: theme.card,
                          borderColor: theme.error,
                          opacity: cancelling ? 0.6 : 1,
                        },
                      ]}
                    >
                      <Text style={[styles.cancelActionText, styles.desktopCancelActionText, { color: theme.error }]}>
                        {cancelling ? "Cancelling..." : "Cancel booking"}
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              ) : booking.status === "confirmed" ? (
                <Pressable accessibilityRole="button" accessibilityLabel="Show check-in QR code" onPress={() => setShowQr(true)} style={[styles.qrInfo, { backgroundColor: theme.card, borderColor: theme.border }]}>
                  <MaterialIcons name="lock-outline" size={25} color={theme.primary} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.qrTitle, { color: theme.foreground }]}>Check-in QR code</Text>
                    <Text style={[styles.muted, { color: theme.muted }]}>{qrAvailabilityText}</Text>
                  </View>
                </Pressable>
              ) : (
              <View
                style={[
                  styles.qrInfo,
                  { backgroundColor: theme.card, borderColor: theme.border },
                ]}
              >
                <MaterialIcons name={booking.status === "pending" ? "schedule" : "lock-outline"} size={25} color={theme.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.qrTitle, { color: theme.foreground }]}>Check-in QR code</Text>
                  <Text style={[styles.muted, { color: theme.muted }]}>{qrAvailabilityText}</Text>
                </View>
              </View>
              )}
            </View>
          </>
        ) : null}

      </ScrollView>
      {!desktopWeb && canPayBooking ? (
        <TouchableOpacity
          accessibilityRole="button"
          disabled={paying}
          onPress={() => void payNow()}
          style={[
            styles.footerAction,
            { alignSelf: "center", backgroundColor: theme.primary, opacity: paying ? 0.6 : 1 },
          ]}
        >
          <Text style={styles.payActionText}>{paying ? "Preparing payment..." : "Pay now"}</Text>
        </TouchableOpacity>
      ) : null}
      {!desktopWeb && canCancelBooking ? (
          <TouchableOpacity
            accessibilityRole="button"
            disabled={cancelling}
            onPress={cancelBooking}
            style={[
              styles.footerAction,
              {
                alignSelf: "center",
                backgroundColor: theme.card,
                borderColor: theme.error,
                borderWidth: 1,
                opacity: cancelling ? 0.6 : 1,
              },
            ]}
          >
            <Text style={[styles.cancelActionText, { color: theme.error }]}>
              {cancelling ? "Cancelling..." : "Cancel booking"}
            </Text>
          </TouchableOpacity>
        ) : null}
      {booking?.status === "confirmed" ? (
        <Modal visible={showQr} animationType="slide" onRequestClose={() => setShowQr(false)}>
          <SafeAreaView style={[styles.passScreen, { backgroundColor: theme.background }]}>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close check-in QR" onPress={() => setShowQr(false)} style={[styles.passClose, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <MaterialIcons name="close" size={27} color={theme.foreground} />
            </TouchableOpacity>
            <View style={styles.passHeading}>
              <Text style={[styles.passGym, { color: theme.foreground }]}>{booking.gym.name}</Text>
              <Text style={[styles.passSub, { color: theme.muted }]}>{booking.package?.name ?? booking.packageName ?? "Gym booking"} · {formatTime(booking.slotStart)} – {formatTime(booking.slotEnd)}</Text>
            </View>
            <MemberPassQr gymId={booking.gymId} slotStart={booking.slotStart} slotEnd={booking.slotEnd} theme={theme} />
            <View style={styles.passHint}><MaterialIcons name="wb-sunny" size={20} color={theme.muted} /><Text style={[styles.muted, { color: theme.muted }]}>Keep your screen bright when scanning at reception</Text></View>
            <View style={[styles.passFooter, { backgroundColor: theme.card, borderTopColor: theme.border }]}>
              <TouchableOpacity accessibilityRole="button" onPress={() => setShowQr(false)} style={[styles.passDetailsButton, { borderColor: theme.border, backgroundColor: theme.card }]}>
                <Text style={[styles.passDetailsText, { color: theme.foreground }]}>Booking details</Text>
              </TouchableOpacity>
            </View>
          </SafeAreaView>
        </Modal>
      ) : null}
    </SafeAreaView>
  );
}

function showNotice(title: string, message: string) {
  if (Platform.OS === "web") {
    window.alert(title + "\n\n" + message);
  } else {
    Alert.alert(title, message);
  }
}

function DetailRow({
  label,
  value,
  theme,
  desktop = false,
  highlight = false,
}: {
  label: string;
  value: string;
  theme: ThemePalette;
  desktop?: boolean;
  highlight?: boolean;
}) {
  return (
    <View style={[
      styles.row,
      desktop && styles.desktopRow,
      { borderBottomColor: theme.border },
    ]}>
      <Text style={[
        styles.label,
        desktop && styles.desktopRowLabel,
        { color: theme.muted },
      ]}>
        {label}
      </Text>
      <Text style={[
        styles.value,
        desktop && styles.desktopRowValue,
        highlight && desktop && styles.desktopHighlightValue,
        { color: highlight && desktop ? theme.primary : theme.foreground },
      ]}>
        {value}
      </Text>
    </View>
  );
}

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("en", {
    timeZone: "Africa/Addis_Ababa",
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

const formatTime = (value: string) =>
  new Date(value).toLocaleTimeString("en", {
    timeZone: "Africa/Addis_Ababa",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });

const formatDateTime = (value: string) =>
  new Date(value).toLocaleString("en", {
    timeZone: "Africa/Addis_Ababa",
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

const formatEtb = (value: number | string) =>
  `ETB ${Number(value).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

const statusColor = (status: MyBooking["status"]) => {
  if (status === "confirmed") return { background: "#DDF5E8", text: "#12653C" };
  if (status === "pending") return { background: "#FFF2D6", text: "#875500" };
  if (["cancelled", "payment_failed", "expired"].includes(status)) {
    return { background: "#FDE7E5", text: "#B42318" };
  }
  return { background: "#E5EDFF", text: "#2454D6" };
};

const qrUnavailableMessage = (status: MyBooking["status"]) => {
  if (status === "pending") return "Your QR code will be available after payment is confirmed.";
  if (status === "cancelled") return "Cancelled bookings cannot be used for check-in.";
  if (status === "expired") return "This booking has expired and cannot be used for check-in.";
  if (status === "payment_failed") return "Complete payment to make a check-in QR available.";
  if (status === "checked_in") return "You have already checked in for this booking.";
  return "A check-in QR code is not available for this booking.";
};

const formatStatus = (value: string) =>
  value
    .toLocaleLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toLocaleUpperCase() + part.slice(1))
    .join(" ");

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { flexGrow: 1, paddingBottom: 28, gap: 16 },
  desktopContent: {
    width: "92%",
    maxWidth: 1440,
    alignSelf: "center",
    alignItems: "stretch",
    paddingHorizontal: 0,
    paddingTop: 30,
    paddingBottom: 40,
    gap: 0,
  },
  desktopHeading: { marginBottom: 20, gap: 8 },
  desktopBreadcrumb: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 2 },
  desktopBreadcrumbText: { ...bookingTypography.caption, fontWeight: "600" },
  desktopPageTitle: { ...bookingTypography.pageTitle, fontWeight: "800", letterSpacing: -0.5 },
  desktopCardsGrid: { flexDirection: "row", flexWrap: "wrap", alignItems: "flex-start", gap: 16 },
  loading: { marginTop: 80 },
  state: { alignItems: "center", gap: 14, marginTop: 60 },
  message: { textAlign: "center", lineHeight: 22 },
  card: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    gap: 0,
    marginHorizontal: 20,
  },
  desktopBookingCard: { width: "65%", marginHorizontal: 0, padding: 24, borderRadius: 16 },
  desktopAddOnCard: { width: "32%", minWidth: 280, marginHorizontal: 0, padding: 22, borderRadius: 16 },
  desktopQrCard: {
    width: "65%",
    minHeight: 232,
    marginHorizontal: 0,
    padding: 20,
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 14,
  },
  desktopQrPrompt: { flex: 1, width: "100%", alignItems: "center", justifyContent: "center", gap: 8 },
  desktopQrIcon: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" },
  desktopQrTitle: { fontSize: 16, marginBottom: 0 },
  desktopQrDescription: { maxWidth: 480, ...bookingTypography.secondary, textAlign: "center" },
  desktopActionDivider: { width: "100%", height: StyleSheet.hairlineWidth, marginTop: 12, marginBottom: 14 },
  desktopInlineAction: { width: "100%", minHeight: 42, borderRadius: 8, borderWidth: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 14 },
  desktopPayActionText: { color: "#FFFFFF", ...bookingTypography.button },
  desktopCancelActionText: { ...bookingTypography.button },
  gymName: { fontSize: 19, fontWeight: "700" },
  gymHeader: { flexDirection: "row", alignItems: "center", gap: 12, paddingBottom: 12 },
  desktopGymHeader: { paddingBottom: 12, marginBottom: 2, borderBottomWidth: StyleSheet.hairlineWidth, gap: 10 },
  gymIcon: { width: 72, height: 72, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  desktopGymIcon: { width: 52, height: 52, borderRadius: 14 },
  gymDetails: { flex: 1, gap: 3 },
  desktopGymName: { ...bookingTypography.sectionTitle },
  location: { flexDirection: "row", alignItems: "center", gap: 4 },
  statusBadge: { borderRadius: 18, paddingHorizontal: 11, paddingVertical: 7 },
  desktopStatusBadge: { borderRadius: 14, paddingHorizontal: 9, paddingVertical: 4 },
  statusText: { fontSize: 13, fontWeight: "600" },
  desktopStatusText: { ...bookingTypography.caption },
  sectionTitle: { fontSize: 17, fontWeight: "700" },
  desktopSectionTitle: { ...bookingTypography.label, marginBottom: 6 },
  addOn: { gap: 3, paddingVertical: 4 },
  addOnTitle: { fontSize: 15, fontWeight: "600" },
  desktopAddOnTitle: { ...bookingTypography.body, fontWeight: "600" },
  desktopLocation: { ...bookingTypography.secondary },
  refundReviewNotice: { flexDirection: "row", alignItems: "flex-start", gap: 9, padding: 12, marginTop: 12, borderRadius: 12, borderWidth: 1 },
  amountMismatch: { fontSize: 12, lineHeight: 17, marginTop: 8 },
  muted: { fontSize: 14, lineHeight: 21 },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: "#9A9A9A",
    marginVertical: 2,
  },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 16, paddingVertical: 11, borderBottomWidth: StyleSheet.hairlineWidth },
  desktopRow: { paddingVertical: 10, gap: 12 },
  label: { flex: 1, fontSize: 15 },
  desktopRowLabel: { ...bookingTypography.body },
  value: { flex: 1, fontSize: 15, fontWeight: "500", textAlign: "right" },
  desktopRowValue: { ...bookingTypography.body, fontWeight: "600" },
  desktopHighlightValue: { ...bookingTypography.sectionTitle, fontWeight: "800" },
  qrInfo: { borderWidth: 1, borderRadius: 22, padding: 18, marginHorizontal: 20, flexDirection: "row", alignItems: "center", gap: 14 },
  qrTitle: { fontSize: 16, fontWeight: "700", marginBottom: 3 },
  qrCard: {
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 16,
    padding: 18,
    gap: 16,
    marginHorizontal: 20,
  },
  qrState: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 18,
    gap: 10,
    marginHorizontal: 20,
  },
  qr: { backgroundColor: "#FFFFFF", borderRadius: 12, padding: 16 },
  action: {
    minWidth: 120,
    alignItems: "center",
    borderRadius: 10,
    padding: 12,
  },
  footerAction: { marginHorizontal: 20, marginTop: 10, marginBottom: 12, minHeight: 62, alignItems: "center", justifyContent: "center", borderRadius: 18, padding: 12 },
  passScreen: { flex: 1, paddingTop: 18, alignItems: "center" },
  passClose: { position: "absolute", top: 18, right: 20, zIndex: 1, width: 54, height: 54, borderRadius: 18, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  passHeading: { alignItems: "center", marginTop: 72, marginBottom: 42, paddingHorizontal: 24 },
  passGym: { fontSize: 28, fontWeight: "700", marginBottom: 7 },
  passSub: { fontSize: 15, textAlign: "center" },
  passHint: { flexDirection: "row", gap: 10, alignItems: "center", marginTop: 20, paddingHorizontal: 22 },
  passFooter: { marginTop: "auto", width: "100%", paddingHorizontal: 20, paddingVertical: 18, borderTopWidth: 1 },
  passDetailsButton: { minHeight: 64, borderWidth: 1, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  passDetailsText: { fontSize: 16, fontWeight: "600" },
  actionText: { color: "#FFFFFF", fontWeight: "700" },
  cancelActionText: { fontWeight: "700" },
  payActionText: { color: "#FFFFFF", fontWeight: "700" },
});
