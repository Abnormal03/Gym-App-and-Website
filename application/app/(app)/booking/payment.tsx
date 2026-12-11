// app/booking/payment.tsx
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Linking,
  Alert,
  Platform,
  useWindowDimensions,
} from "react-native";
import { useState } from "react";
import { useRouter } from "expo-router";
import { useBookingStore } from "../../../src/store/booking.store";
import { useCountdown } from "../../../src/hooks/useCountdown";
import { useTheme } from "../../../src/hooks/useTheme";
import type { ThemePalette } from "../../../src/constants/colors";
import { bookingService } from "../../../src/services/booking.service";
import { usesWebCookieSession } from "../../../src/services/localBaseUrl";
import { bookingTypography } from "../../../src/components/booking/bookingTypography";
import { getUserErrorMessage } from "../../../src/utils/apiError";

export default function BookingPaymentScreen() {
  const router = useRouter();
  const store = useBookingStore();
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const desktopWeb = Platform.OS === "web" && width >= 960;
  const styles = createStyles(theme, desktopWeb);
  const countdown = useCountdown(store.expiresAt);
  const [paymentLoading, setPaymentLoading] = useState(false);

  const formatSlotTime = (iso: string) => {
    return new Date(iso).toLocaleTimeString("en-US", {
      timeZone: "Africa/Addis_Ababa",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  };

  const handleOpenChapa = async () => {
    if (paymentLoading) return;
    if (!store.bookingId) {
      Alert.alert("Payment unavailable", "The booking could not be restored. Please check My Bookings.");
      return;
    }

    setPaymentLoading(true);
    try {
      let checkoutUrl = store.checkoutUrl;
      if (!checkoutUrl || !store.txRef) {
        const payment = await bookingService.initializePayment(
          store.bookingId,
          Platform.OS !== "web",
          usesWebCookieSession,
        );
        checkoutUrl = payment.checkoutUrl;
        await store.updatePendingPayment({ txRef: payment.txRef, checkoutUrl });
      }
      await Linking.openURL(checkoutUrl);
    } catch (error) {
      Alert.alert(
        "Payment unavailable",
        getUserErrorMessage(error, "The payment page could not be opened. Please try again."),
      );
    } finally {
      setPaymentLoading(false);
    }
  };

  const handleAlreadyPaid = () => {
    if (!store.txRef) return;
    router.replace(`/booking/confirmation?tx_ref=${store.txRef}`);
  };

  const handleCancel = async () => {
    if (Platform.OS === "web") {
      const response = await window.confirm(
        "Do you want to cancel this booking?",
      );
      if (response) {
        await cancelOnServer();
      }
      return;
    }
    Alert.alert(
      "Cancel Booking?",
      "Your booking will be released and the slot will be freed.",
      [
        { text: "Keep", style: "cancel" },
        {
          text: "Cancel Booking",
          style: "destructive",
          onPress: () => { void cancelOnServer(); },
        },
      ],
    );
  };

  const cancelOnServer = async () => {
    if (!store.bookingId) {
      Alert.alert("Unable to cancel", "The booking could not be restored. Check My Bookings for its status.");
      return;
    }
    try {
      await bookingService.cancel(store.bookingId);
      await store.clearPendingBooking();
      router.replace("/(drawer)/(tabs)");
    } catch (error) {
      Alert.alert(
        "Unable to cancel booking",
        getUserErrorMessage(error, "Your booking could not be cancelled. Please try again."),
      );
    }
  };

  if (countdown.isExpired) {
    return (
      <View style={styles.centered}>
        <Text style={styles.expiredIcon}>⏰</Text>
        <Text style={styles.expiredTitle}>Payment window passed</Text>
        <Text style={styles.expiredMessage}>
          The server will confirm whether the booking expired. Check payment status before starting another booking.
        </Text>
        {store.txRef ? (
          <TouchableOpacity onPress={handleAlreadyPaid} style={styles.primaryBtn}>
            <Text style={styles.primaryBtnText}>Check payment status</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity onPress={() => { void cancelOnServer(); }} style={styles.primaryBtn}>
            <Text style={styles.primaryBtnText}>Cancel booking and return home</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.heading}>Complete Payment</Text>
        <Text style={styles.subheading}>
          Tap "Pay with Chapa" to open the payment page. Your booking is held
          while the server payment window is open.
        </Text>

        {/* Countdown Timer */}
        <View
          style={[
            styles.timerCard,
            countdown.minutes < 5 && styles.timerCardUrgent,
          ]}
        >
          <Text style={styles.timerLabel}>Time remaining to pay</Text>
          <Text
            style={[
              styles.timerValue,
              countdown.minutes < 5 && styles.timerValueUrgent,
            ]}
          >
            {countdown.formatted}
          </Text>
        </View>

        {/* Booking Summary */}
        <View style={styles.summaryCard}>
          <Text style={styles.summaryGym}>{store.gymName}</Text>
          <Text style={styles.summaryPackage}>{store.packageName}</Text>
          {store.slotStart && store.slotEnd && (
            <Text style={styles.summarySlot}>
              {formatSlotTime(store.slotStart)} →{" "}
              {formatSlotTime(store.slotEnd)}
            </Text>
          )}
          <Text style={styles.summarySlot}>
            {store.bookingType === "GROUP"
              ? `Group booking · ${store.headcount} people`
              : "Individual booking"}
          </Text>
          <Text style={styles.summaryPrice}>
            ETB {(store.totalAmount ?? store.packagePrice)?.toFixed(2)}
          </Text>
        </View>

        {/* Pay with Chapa */}
        <TouchableOpacity disabled={paymentLoading} onPress={handleOpenChapa} style={[styles.chapaBtn, paymentLoading && { opacity: 0.65 }]}>
          <Text style={styles.chapaBtnText}>{paymentLoading ? "Preparing payment…" : "Pay with Chapa"}</Text>
          <Text style={styles.chapaBtnSub}>
            telebirr · CBE Birr · bank transfer · card
          </Text>
        </TouchableOpacity>

        {/* Fallback — if deep link doesn't fire */}
        <TouchableOpacity
          onPress={handleAlreadyPaid}
          style={styles.alreadyPaidBtn}
          disabled={!store.txRef}
        >
          <Text style={[styles.alreadyPaidText, !store.txRef && { color: theme.subtle }]}>{store.txRef ? "I've already paid →" : "Payment link will be available after retrying"}</Text>
        </TouchableOpacity>
      </View>

      {/* Cancel at bottom */}
      <TouchableOpacity onPress={handleCancel} style={styles.cancelBtn}>
        <Text style={styles.cancelText}>Cancel Booking</Text>
      </TouchableOpacity>
    </View>
  );
}

const createStyles = (theme: ThemePalette, desktopWeb: boolean) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    content: { flex: 1, padding: 24 },
    centered: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      padding: 32,
    },

    heading: {
      fontSize: desktopWeb ? bookingTypography.pageTitle.fontSize : 24,
      lineHeight: desktopWeb ? bookingTypography.pageTitle.lineHeight : undefined,
      fontWeight: "700",
      color: theme.foreground,
      marginBottom: 8,
    },
    subheading: {
      fontSize: 14,
      color: theme.muted,
      marginBottom: 28,
      lineHeight: 21,
    },

    // Timer
    timerCard: {
      backgroundColor: theme.input,
      borderRadius: 16,
      padding: 20,
      alignItems: "center",
      marginBottom: 20,
    },
    timerCardUrgent: { backgroundColor: "#fff3e0" },
    timerLabel: {
      fontSize: desktopWeb ? bookingTypography.caption.fontSize : 13,
      color: theme.muted,
      marginBottom: 8,
    },
    timerValue: {
      fontSize: 42,
      fontWeight: "700",
      color: theme.foreground,
      letterSpacing: 2,
    },
    timerValueUrgent: { color: theme.error },

    // Summary
    summaryCard: {
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 12,
      padding: 16,
      marginBottom: 24,
    },
    summaryGym: {
      fontSize: 16,
      fontWeight: "600",
      color: theme.foreground,
      marginBottom: 4,
    },
    summaryPackage: { fontSize: 14, color: theme.muted, marginBottom: 4 },
    summarySlot: {
      fontSize: desktopWeb
        ? bookingTypography.secondary.fontSize
        : 13,
      lineHeight: desktopWeb
        ? bookingTypography.secondary.lineHeight
        : undefined,
      color: theme.muted,
      marginBottom: 8,
    },
    summaryPrice: { fontSize: 20, fontWeight: "700", color: theme.foreground },

    // Chapa button
    chapaBtn: {
      backgroundColor: "#1a237e",
      borderRadius: 12,
      padding: 18,
      alignItems: "center",
      marginBottom: 16,
    },
    chapaBtnText: {
      color: "#fff",
      fontSize: desktopWeb ? bookingTypography.button.fontSize : 17,
      fontWeight: "700",
      marginBottom: 4,
    },
    chapaBtnSub: { color: "rgba(255,255,255,0.7)", fontSize: 12 },

    alreadyPaidBtn: { alignItems: "center", padding: 12 },
    alreadyPaidText: { color: theme.primary, fontSize: 14, fontWeight: "500" },

    // Cancel
    cancelBtn: { padding: 20, alignItems: "center" },
    cancelText: { color: theme.error, fontSize: 14 },

    // Expired
    expiredIcon: { fontSize: 56, marginBottom: 16 },
    expiredTitle: {
      fontSize: desktopWeb ? bookingTypography.pageTitle.fontSize : 22,
      lineHeight: desktopWeb ? bookingTypography.pageTitle.lineHeight : undefined,
      fontWeight: "700",
      color: theme.foreground,
      marginBottom: 10,
    },
    expiredMessage: {
      fontSize: 14,
      color: theme.muted,
      textAlign: "center",
      lineHeight: 22,
      marginBottom: 32,
    },
    primaryBtn: {
      backgroundColor: theme.primary,
      borderRadius: 12,
      paddingHorizontal: 32,
      paddingVertical: 14,
    },
    primaryBtnText: {
      color: "#fff",
      fontSize: desktopWeb ? bookingTypography.button.fontSize : 16,
      fontWeight: "600",
    },
  });
