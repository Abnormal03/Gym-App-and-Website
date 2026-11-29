import {
  View,
  Text,
  Alert,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { useBookingStore } from "../../../src/store/booking.store";
import { bookingService } from "../../../src/services/booking.service";
import { useTheme } from "../../../src/hooks/useTheme";
import { ScreenHeader } from "../../../src/components/common/ScreenHeader";
import { MaterialIcons } from "@expo/vector-icons";
import type { ThemePalette } from "../../../src/constants/colors";
import type {
  CheckoutRequest,
  CheckoutQuoteResponse,
} from "../../../src/types/booking.types";

export default function BookingNewScreen() {
  const router = useRouter();
  const store = useBookingStore();
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const [loading, setLoading] = useState(false);

  const [step, setStep] = useState<"idle" | "creating">(
    "idle",
  );
  const [error, setError] = useState<string | null>(null);
  const [quote, setQuote] = useState<CheckoutQuoteResponse["data"] | null>(
    null,
  );
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [quoteRefresh, setQuoteRefresh] = useState(0);

  const checkoutRequest = useMemo<CheckoutRequest | null>(() => {
    if (
      !store.gymId ||
      !store.packageId ||
      !store.slotStart ||
      !store.durationHours
    )
      return null;
    // const startsAt = new Date(store.slotStart).toISOString();
    const request: CheckoutRequest = {
      gymId: store.gymId,
      packageId: store.packageId,
      bookingType: store.bookingType ?? "SINGLE",
      headcount: store.bookingType === "GROUP" ? store.headcount : 1,
      startsAt: store.slotStart,
      durationMinutes: Math.round(store.durationHours * 60),
    };
    if (store.supportChoice) {
      if (!store.supportChoice.packageId) return null;
      request.provider = {
        ...(store.supportChoice.type === 'trainer' && store.supportChoice.assignmentMode === 'RANDOM_GYM'
          ? { mode: 'RANDOM_GYM' as const }
          : { mode: 'PRIVATE' as const, providerId: store.supportChoice.id }),
        providerPackageId: store.supportChoice.packageId,
        firstSessionStartsAt:
          store.supportChoice.firstSessionStartsAt || store.slotStart,
      };
    }
    if (store.nutritionChoice)
      request.consultation = { consultantId: store.nutritionChoice.id };
    return request;
  }, [
    store.gymId,
    store.packageId,
    store.slotStart,
    store.durationHours,
    store.bookingType,
    store.headcount,
    store.supportChoice,
    store.nutritionChoice,
  ]);

  useEffect(() => {
    let active = true;
    setQuote(null);
    setQuoteError(null);
    if (!checkoutRequest) {
      setQuoteLoading(false);
      return () => {
        active = false;
      };
    }
    setQuoteLoading(true);
    bookingService
      .quoteCheckout(checkoutRequest)
      .then((response) => {
        if (!response.success || !response.data)
          throw new Error("The server did not return a checkout quote.");
        if (active) setQuote(response.data);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const message = typeof err === "string"
          ? err
          : err instanceof Error
            ? err.message
            : "Unable to calculate the checkout total.";
        setQuoteError(
          message === "DUPLICATE_BOOKING"
            ? "You already have a booking at this gym that overlaps this time. Choose another time or manage your existing booking."
            : message,
        );
      })
      .finally(() => {
        if (active) setQuoteLoading(false);
      });
    return () => {
      active = false;
    };
  }, [checkoutRequest, quoteRefresh]);

  const formatCheckIn = (iso: string) => {
    const d = new Date(iso);
    return (
      d.toLocaleDateString("en-US", {
        timeZone: "Africa/Addis_Ababa",
        weekday: "short",
        month: "short",
        day: "numeric",
      }) +
      " · " +
      d.toLocaleTimeString("en-US", {
        timeZone: "Africa/Addis_Ababa",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      })
    );
  };

  const formatCheckOutTime = (iso: string) =>
    new Date(iso).toLocaleTimeString("en-US", {
      timeZone: "Africa/Addis_Ababa",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });

  const formatExpiryDate = (iso: string) =>
    new Date(iso).toLocaleDateString("en-US", {
      timeZone: "Africa/Addis_Ababa",
      month: "short",
      day: "numeric",
      year: "numeric",
    });

  const formatDurationLabel = () => {
    if (!store.slotStart || !store.slotEnd) return "";
    // Show the selected Addis-time workout duration saved with the booking.
    return store.durationHours
      ? (() => {
          const h = Math.floor(store.durationHours);
          const m = Math.round((store.durationHours - h) * 60);
          if (h === 0) return `${m}m`;
          if (m === 0) return `${h}h`;
          return `${h}h ${m}m`;
        })()
      : "-";
  };

  const handleConfirm = async () => {
    if (!checkoutRequest || !quote) {
      setError(
        "Checkout is not ready yet. Please review the quote and try again.",
      );
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setStep("creating");
      const checkoutRequestForCreation: CheckoutRequest = {
        ...checkoutRequest,
        expectedTotal: Number(quote.total),
        returnToApp: Platform.OS !== "web",
        ...(checkoutRequest.consultation
          ? { consultation: { assignmentToken: quote.consultationAssignmentToken } }
          : {}),
        ...(checkoutRequest.provider?.mode === 'RANDOM_GYM'
          ? { provider: { ...checkoutRequest.provider, assignmentToken: quote.providerAssignmentToken } }
          : {}),
      };
      if (checkoutRequest.consultation && !quote.consultationAssignmentToken) {
        throw new Error("The consultant quote expired. Please refresh the quote.");
      }
      if (checkoutRequest.provider?.mode === 'RANDOM_GYM' && !quote.providerAssignmentToken) {
        throw new Error("The trainer assignment quote expired. Please refresh the quote.");
      }
      const checkoutResponse = await bookingService.createCheckout(checkoutRequestForCreation);
      if (!checkoutResponse.success || !checkoutResponse.data?.bookingId)
        throw new Error("The server did not create the booking checkout.");
      if (!checkoutResponse.data.requiresPayment) {
        Alert.alert(
          "Booking created",
          "Your booking was created. You can check its status in My Bookings.",
        );
        router.replace("/(drawer)/(tabs)/bookings");
        return;
      }
      const paymentResponse = checkoutResponse.data;
      if (
        (!paymentResponse.txRef || !paymentResponse.checkoutUrl) &&
        !paymentResponse.paymentInitializationPending
      ) {
        throw new Error("The server did not return payment details.");
      }
      const serverExpiry = checkoutResponse.data.expiresAt;
      const expiresAt =
        serverExpiry && Number.isFinite(new Date(serverExpiry).getTime())
          ? new Date(serverExpiry).toISOString()
          : new Date(Date.now() + 30 * 60 * 1000).toISOString();
      await store.savePendingBooking({
        bookingId: checkoutResponse.data.bookingId,
        txRef: paymentResponse.txRef ?? null,
        checkoutUrl: paymentResponse.checkoutUrl ?? null,
        expiresAt,
        gymName: store.gymName!,
        packageName: store.packageName!,
        packagePrice: store.packagePrice!,
        totalAmount: Number(checkoutResponse.data.totalAmount),
        slotStart: store.slotStart!,
        slotEnd: store.slotEnd!,
        bookingType: store.bookingType,
        headcount: store.headcount,
        gymId: store.gymId!,
        packageId: store.packageId!,
      });
      router.push("/booking/payment");
    } catch (err) {
      const message = typeof err === "string"
        ? err
        : err instanceof Error
          ? err.message
          : "Unable to create this checkout.";
      const errorCode =
        err && typeof err === "object" && "code" in err
          ? String((err as { code?: unknown }).code ?? "")
          : "";
      if (
        message === "QUOTE_CHANGED" ||
        errorCode === "QUOTE_CHANGED" ||
        message.startsWith("QUOTE_CHANGED:")
      ) {
        setError("The checkout price changed. Review the refreshed total, then confirm again.");
        setQuoteRefresh((attempt) => attempt + 1);
        return;
      }
      if (message === "DUPLICATE_BOOKING" || errorCode === "DUPLICATE_BOOKING") {
        setError("You already have a booking at this gym that overlaps this time. Choose another time or manage your existing booking.");
        return;
      }
      setError(
        message,
      );
    } finally {
      setLoading(false);
      setStep("idle");
    }
  };

  // Dynamic button label that reflects what's currently happening
  const buttonLabel = () => {
    if (step === "creating") return "Creating booking...";
    if (quoteLoading) return "Calculating total...";
    return "Confirm & Proceed to Payment";
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.screen}>
        <ScreenHeader
          title="Confirm booking"
          subtitle="Review before payment"
          hideAccountButton
          boxedBackButton
          onBackPress={() => {
            if (router.canGoBack()) router.back();
            else if (store.gymId) router.replace(`/gym/${store.gymId}`);
            else router.replace("/(drawer)/(tabs)");
          }}
        />
        <ScrollView style={styles.container} contentContainerStyle={styles.content}>

      {/* Summary Card */}
      <View style={styles.summaryCard}>
        <Row label="Gym" value={store.gymName ?? "-"} theme={theme} />
        <Divider theme={theme} />
        <Row label="Package" value={store.packageName ?? "-"} theme={theme} />
        <Divider theme={theme} />
        <Row
          label="Check-in"
          value={store.slotStart ? formatCheckIn(store.slotStart) : "-"}
          theme={theme}
        />
        <Divider theme={theme} />
        <Row
          label="Check-out"
          value={store.slotEnd ? formatCheckOutTime(store.slotEnd) : "-"}
          theme={theme}
        />
        <Divider theme={theme} />
        <Row label="Duration" value={formatDurationLabel()} theme={theme} />
        <Divider theme={theme} />
        <Row
          label="Booking type"
          value={
            store.bookingType === "GROUP"
              ? `Group · ${store.headcount} people`
              : "Individual"
          }
          theme={theme}
        />
        <Divider theme={theme} />
        <Row
          label="Valid until"
          value={store.slotEnd ? formatExpiryDate(store.slotEnd) : "-"}
          theme={theme}
        />
        <Divider theme={theme} />
        <Row
          label={
            store.bookingType === "GROUP"
              ? "Gym Package Base Price"
              : "Gym Package Price"
          }
          value={`ETB ${store.packagePrice?.toFixed(2) ?? "0.00"}`}
          theme={theme}
        />
      </View>

      {quoteLoading && (
        <View style={styles.quoteState}>
          <ActivityIndicator color={theme.primary} />
          <Text style={{ color: theme.muted }}>Calculating your total…</Text>
        </View>
      )}
      {quoteError && (
        <TouchableOpacity
          onPress={() => setQuoteRefresh((attempt) => attempt + 1)}
        >
          <Text style={styles.errorText}>{quoteError} · Tap to retry</Text>
        </TouchableOpacity>
      )}
      {quote && (
        <View style={styles.quoteCard}>
          <Text
            style={[styles.pendingAddonsTitle, { color: theme.foreground }]}
          >
            Checkout total
          </Text>
          {quote.items.map((item, index) => (
            <View key={item.type + index}>
              <View style={styles.pendingAddonRow}>
                <Text style={[styles.pendingAddonLabel, { color: theme.muted }]}>
                  {item.label}
                </Text>
                <Text
                  style={[styles.pendingAddonPrice, { color: theme.foreground }]}
                >
                  ETB {Number(item.amount).toFixed(2)}
                </Text>
              </View>
              {item.type === "GYM_BOOKING" && item.coveredByMembership && (
                <Text style={{ color: theme.muted, fontSize: 11, paddingHorizontal: 10 }}>
                  Covered by your active gym package
                </Text>
              )}
            </View>
          ))}
          <Divider theme={theme} />
          <Row
            label="Total"
            theme={theme}
            value={"ETB " + Number(quote.total).toFixed(2)}
            highlight
          />
        </View>
      )}

      {/* 30-min expiry notice */}
      <View style={styles.noticeBox}>
          <MaterialIcons name="schedule" size={21} color={theme.primary} />
          <Text style={styles.noticeText}>
            After confirming, you have <Text style={styles.noticeBold}>30 minutes</Text> to complete payment. The slot is released if unpaid.
          </Text>
      </View>

      {error && <Text style={styles.errorText}>{error}</Text>}

        </ScrollView>
        <View style={styles.footer}>
          <TouchableOpacity
            onPress={handleConfirm}
            disabled={loading || quoteLoading || !quote}
            style={[
              styles.confirmBtn,
              (loading || quoteLoading || !quote) && styles.btnDisabled,
            ]}
          >
            {loading ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator color="#fff" style={{ marginRight: 10 }} />
                <Text style={styles.confirmBtnText}>{buttonLabel()}</Text>
              </View>
            ) : (
              <Text style={styles.confirmBtnText}>Confirm and proceed to payment</Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              if (router.canGoBack()) router.back();
              else if (store.gymId) router.replace(`/gym/${store.gymId}`);
              else router.replace("/(drawer)/(tabs)");
            }}
            disabled={loading}
            style={styles.backBtn}
          >
            <Text style={styles.backBtnText}>Go back</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

// ─── Small helpers ─────────────────────────────────────────────────────────────
const Row = ({
  label,
  value,
  highlight = false,
  theme,
}: {
  label: string;
  value: string;
  highlight?: boolean;
  theme: ThemePalette;
}) => (
  <View style={rowStyles.row}>
    <Text style={[rowStyles.label, { color: theme.muted }]}>{label}</Text>
    <Text
      style={[
        rowStyles.value,
        { color: highlight ? theme.primary : theme.foreground },
        highlight && rowStyles.highlighted,
      ]}
    >
      {value}
    </Text>
  </View>
);

const Divider = ({ theme }: { theme: ThemePalette }) => (
  <View style={{ height: 1, backgroundColor: theme.border }} />
);

const rowStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 13,
    paddingHorizontal: 16,
  },
  label: { fontSize: 15 },
  value: {
    fontSize: 15,
    fontWeight: "500",
    maxWidth: "60%",
    textAlign: "right",
  },
  highlighted: { fontSize: 16, fontWeight: "700" },
});

const createStyles = (theme: ThemePalette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: theme.background },
    screen: { flex: 1, width: "100%", maxWidth: 560, alignSelf: "center" },
    container: { flex: 1, backgroundColor: theme.background },
    content: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 24 },
    heading: {
      fontSize: 24,
      fontWeight: "700",
      color: theme.foreground,
      marginBottom: 6,
    },
    subheading: { fontSize: 14, color: theme.muted, marginBottom: 28 },

    summaryCard: {
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 18,
      backgroundColor: theme.card,
      overflow: "hidden",
      marginBottom: 20,
    },
    quoteCard: {
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 16,
      backgroundColor: theme.card,
      overflow: "hidden",
      marginBottom: 20,
      padding: 5,
      gap: 5,
    },
    quoteState: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      padding: 16,
    },
    pendingAddonsCard: {
      padding: 16,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 14,
      marginBottom: 20,
      gap: 12,
    },
    pendingAddonsTitle: {
      color: theme.foreground,
      fontSize: 16,
      fontWeight: "700",
      paddingHorizontal: 5,
    },
    pendingAddonRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 10,
      gap: 10,
    },
    pendingAddonLabel: {
      flex: 1,
      color: theme.foreground,
      fontSize: 14,
    },
    pendingAddonPrice: {
      color: theme.success,
      fontSize: 14,
      fontWeight: "500",
    },

    noticeBox: {
      backgroundColor: theme.primary + "18",
      borderRadius: 18,
      padding: 16,
      marginTop: 8,
      marginBottom: 22,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    noticeText: { flex: 1, fontSize: 14, color: theme.foreground, lineHeight: 20 },
    noticeBold: { fontWeight: "700" },

    errorText: {
      color: theme.error,
      fontSize: 14,
      marginBottom: 16,
      textAlign: "center",
    },

    footer: {
      backgroundColor: theme.card,
      paddingHorizontal: 20,
      paddingTop: 14,
      paddingBottom: 20,
      borderTopWidth: 1,
      borderTopColor: theme.border,
      gap: 6,
    },
    confirmBtn: {
      backgroundColor: theme.primary,
      borderRadius: 18,
      paddingHorizontal: 16,
      paddingVertical: 18,
      alignItems: "center",
      minHeight: 64,
      justifyContent: "center",
    },
    btnDisabled: { backgroundColor: theme.subtle },
    confirmBtnText: { color: "#fff", fontSize: 16, fontWeight: "600" },
    loadingRow: { flexDirection: "row", alignItems: "center" },

    backBtn: { alignItems: "center", padding: 10 },
    backBtnText: { color: theme.muted, fontSize: 15, fontWeight: "500" },
  });
