// app/(drawer)/(tabs)/bookings.tsx
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Image,
  StyleSheet,
  RefreshControl,
  Modal,
  Dimensions,
  Pressable,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useState } from "react";
import { router, useRouter } from "expo-router";
import { useMyBookings } from "../../../../src/hooks/useMyBookings";
import { MyBooking } from "../../../../src/types/booking.types";
import { useKeepAwake } from "expo-keep-awake";
import { useTheme } from "../../../../src/hooks/useTheme";
import { MaterialIcons } from "@expo/vector-icons";
import { SkeletonCards } from "../../../../src/components/gym/SkeletonLoading";
import { MemberPassQr } from "../../../../src/components/common/MemberPassQr";
import { TabPageHeader } from "../../../../src/components/common/TabPageHeader";

export default function BookingsScreen() {
  const { theme, mode } = useTheme();
  const isDark = mode === "dark";
  const router = useRouter();
  const { upcoming, past, loading, refreshing, error, onRefresh } =
    useMyBookings();

  const [activeTab, setActiveTab] = useState<"upcoming" | "past">("upcoming");
  const [qrBooking, setQrBooking] = useState<MyBooking | null>(null);

  const colors = {
    bg: theme.background,
    card: theme.card,
    border: theme.border,
    text: theme.foreground,
    muted: theme.muted,
    tabActive: theme.primary,
    tabInactive: theme.subtle,
    tabBorder: theme.primary,
  };

  if (loading) {
    return (
      <SafeAreaView edges={["top"]} style={[styles.container, { backgroundColor: colors.bg }]}>
        <SkeletonCards theme={theme} rows={3} variant="booking" />
      </SafeAreaView>
    );
  }

  if (error && upcoming.length + past.length === 0) {
    return (
      <SafeAreaView edges={["top"]} style={[styles.centered, { backgroundColor: colors.bg }]}>
        <Text style={[styles.errorText, { color: theme.error }]}>{error}</Text>
        <TouchableOpacity
          onPress={onRefresh}
          style={[styles.retryBtn, { backgroundColor: theme.primary }]}
        >
          <Text style={[styles.retryText, { color: theme.card }]}>Retry</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const data = activeTab === "upcoming" ? upcoming : past;
  return (
    <SafeAreaView edges={["top"]} style={[styles.container, { backgroundColor: colors.bg }]}>
      <TabPageHeader title="My bookings" />
      {/* Tab Switcher */}
      <View
        style={[
          styles.tabSwitcher,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        {(["upcoming", "past"] as const).map((tab) => (
          <TouchableOpacity
            key={tab}
            onPress={() => setActiveTab(tab)}
            style={[
              styles.tabSwitcherItem,
              activeTab === tab && { backgroundColor: colors.tabActive },
            ]}
          >
            <Text
              style={[
                styles.tabSwitcherText,
                {
                  color: activeTab === tab ? colors.card : colors.text,
                },
              ]}
            >
              {tab === "upcoming"
                ? `Upcoming (${upcoming.length})`
                : `Past (${past.length})`}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {error ? (
        <Text
          style={[
            styles.offlineNote,
            { color: theme.muted, textAlign: "center", paddingVertical: 10 },
          ]}
        >
          Could not refresh — showing saved booking information. Status and QR
          validity may have changed since the last update.
        </Text>
      ) : null}

      {/* Booking List */}
      <FlatList
        data={data}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={
          <EmptyState
            tab={activeTab}
            onBrowse={() => router.push("/(drawer)/(tabs)/")}
            theme={theme}
          />
        }
        renderItem={({ item }) => (
          <BookingCard
            booking={item}
            onShowQR={() => setQrBooking(item)}
            colors={colors}
            theme={theme}
          />
        )}
      />

      {/* QR Modal */}
      {qrBooking && (
        <QRModal
          booking={qrBooking}
          onClose={() => setQrBooking(null)}
          onDetails={() => {
            const bookingId = qrBooking.id;
            setQrBooking(null);
            router.push(`/booking/details/${bookingId}`);
          }}
          isDark={isDark}
          theme={theme}
        />
      )}
    </SafeAreaView>
  );
}

// ─── Booking Card ──────────────────────────────────────────────────────────────
const BookingCard = ({
  booking,
  onShowQR,
  colors,
  theme,
}: {
  booking: MyBooking;
  onShowQR: () => void;
  colors: Record<string, string>;
  theme: any;
}) => {
  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString("en-US", {
      timeZone: "Africa/Addis_Ababa",
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });

  const formatTime = (iso: string) =>
    new Date(iso).toLocaleTimeString("en-US", {
      timeZone: "Africa/Addis_Ababa",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });

  const statusConfig: Record<
    string,
    { label: string; bg: string; text: string }
  > = {
    confirmed: { label: "Confirmed", bg: "#e8f5e9", text: "#2e7d32" },
    pending: { label: "Pending", bg: "#fff8e1", text: "#f57f17" },
    checked_in: { label: "Checked In", bg: "#e3f2fd", text: "#1565c0" },
    cancelled: { label: "Cancelled", bg: "#ffebee", text: "#c62828" },
  };

  const visitWindowEnded =
    booking.status === "confirmed" &&
    new Date(booking.slotEnd).getTime() < Date.now();
  const config = visitWindowEnded
    ? { label: "Visit time ended", bg: theme.input, text: theme.muted }
    : (statusConfig[booking.status] ?? statusConfig.cancelled);

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
    >
      {/* Gym Photo + Info */}
      <View style={styles.cardTop}>
        {booking.gym.photos?.[0] ? (
          <Image
            source={{ uri: booking.gym.photos[0] }}
            style={styles.gymPhoto}
          />
        ) : (
          <View
            style={[
              styles.gymPhoto,
              styles.gymPhotoPlaceholder,
              { backgroundColor: theme.input },
            ]}
          >
            <Text style={{ fontSize: 20 }}>
              <MaterialIcons
                name="fitness-center"
                size={45}
                color={theme.primary}
              />
            </Text>
          </View>
        )}

        <View style={styles.cardInfo}>
          <Text
            style={[styles.gymName, { color: colors.text }]}
            numberOfLines={1}
          >
            {booking.gym.name}
          </Text>
          <Text
            style={[styles.packageName, { color: colors.muted }]}
            numberOfLines={1}
          >
            {booking.package?.name ?? booking.packageName ?? "Gym booking"}
          </Text>
        </View>

        {/* Status Badge */}
        <View style={[styles.statusBadge, { backgroundColor: config.bg }]}>
          <Text style={[styles.statusText, { color: config.text }]}>
            {config.label}
          </Text>
        </View>
      </View>

      <DetailLine
        label="Date"
        value={formatDate(booking.slotStart)}
        colors={colors}
      />
      <DetailLine
        label="Time"
        value={`${formatTime(booking.slotStart)} – ${formatTime(booking.slotEnd)}`}
        colors={colors}
      />
      <DetailLine
        label="Members"
        value={String(booking.headcount ?? 1)}
        colors={colors}
      />
      <DetailLine
        label="Booking ID"
        value={`#${booking.id}`}
        colors={colors}
        last
      />

      {/* Show QR — only for confirmed bookings */}
      {booking.status === "confirmed" && !visitWindowEnded && (
        <TouchableOpacity
          onPress={onShowQR}
          style={[styles.qrBtn, { backgroundColor: theme.primary }]}
        >
          <Text style={styles.qrBtnText}>Show check-in QR</Text>
        </TouchableOpacity>
      )}
      {visitWindowEnded ? (
        <Text
          style={[
            styles.slotTime,
            { color: colors.muted, paddingVertical: 10, textAlign: "center" },
          ]}
        >
          Check-in is no longer available for this time slot.
        </Text>
      ) : null}
      <TouchableOpacity
        onPress={() => router.push(`/booking/details/${booking.id}`)}
        style={[
          styles.cardDetailsBtn,
          { borderColor: colors.border, backgroundColor: colors.card },
        ]}
      >
        <Text style={[styles.cardDetailsBtnText, { color: colors.text }]}>
          View details
        </Text>
      </TouchableOpacity>
      {booking.status === "confirmed" && !visitWindowEnded ? (
        <Text style={[styles.qrAvailability, { color: colors.muted }]}>
          QR opens 30 minutes before your booking
        </Text>
      ) : null}
    </View>
  );
};

function DetailLine({
  label,
  value,
  colors,
  last = false,
}: {
  label: string;
  value: string;
  colors: Record<string, string>;
  last?: boolean;
}) {
  return (
    <View
      style={[
        styles.detailLine,
        !last && {
          borderBottomColor: colors.border,
          borderBottomWidth: StyleSheet.hairlineWidth,
        },
      ]}
    >
      <Text style={[styles.detailLabel, { color: colors.muted }]}>{label}</Text>
      <Text style={[styles.detailValue, { color: colors.text }]}>{value}</Text>
    </View>
  );
}

// ─── QR Modal ─────────────────────────────────────────────────────────────────
const QRModal = ({
  booking,
  onClose,
  onDetails,
  isDark,
  theme,
}: {
  booking: MyBooking | null;
  onClose: () => void;
  onDetails: () => void;
  isDark: boolean;
  theme: ReturnType<typeof useTheme>["theme"];
}) => {
  useKeepAwake(); // prevent screen dimming while showing QR

  if (!booking) return null;

  const formatTime = (iso: string) =>
    new Date(iso).toLocaleTimeString("en-US", {
      timeZone: "Africa/Addis_Ababa",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View
        style={[styles.qrModal, { backgroundColor: isDark ? "#000" : "#fff" }]}
      >
        {/* Close Button */}
        <TouchableOpacity onPress={onClose} style={styles.qrModalClose}>
          <Text style={{ fontSize: 24, color: isDark ? "#fff" : "#111" }}>
            ✕
          </Text>
        </TouchableOpacity>

        <Text
          style={[styles.qrModalTitle, { color: isDark ? "#fff" : "#111" }]}
        >
          {booking.gym.name}
        </Text>
        <Text style={[styles.qrModalSub, { color: isDark ? "#888" : "#666" }]}>
          {booking.package?.name ?? booking.packageName ?? "Gym booking"} ·{" "}
          {formatTime(booking.slotStart)} → {formatTime(booking.slotEnd)}
        </Text>

        <MemberPassQr
          gymId={booking.gymId}
          slotStart={booking.slotStart}
          slotEnd={booking.slotEnd}
          theme={theme}
        />

        <Text style={[styles.qrHint, { color: isDark ? "#666" : "#aaa" }]}>
          Keep this screen bright when scanning at reception
        </Text>
        <TouchableOpacity
          accessibilityRole="button"
          onPress={onDetails}
          style={[styles.detailsBtn, { borderColor: isDark ? "#fff" : "#111" }]}
        >
          <Text
            style={[styles.detailsBtnText, { color: isDark ? "#fff" : "#111" }]}
          >
            Booking details
          </Text>
        </TouchableOpacity>
      </View>
    </Modal>
  );
};

// ─── Empty State ──────────────────────────────────────────────────────────────
const EmptyState = ({
  tab,
  onBrowse,
  theme,
}: {
  tab: "upcoming" | "past";
  onBrowse: () => void;
  theme: ReturnType<typeof useTheme>["theme"];
}) => (
  <View style={styles.emptyState}>
    <Text style={styles.emptyIcon}>{tab === "upcoming" ? "📅" : "📋"}</Text>
    <Text style={[styles.emptyTitle, { color: theme.foreground }]}>
      {tab === "upcoming" ? "No upcoming bookings" : "No past bookings"}
    </Text>
    <Text style={[styles.emptyMessage, { color: theme.muted }]}>
      {tab === "upcoming"
        ? "Find a gym and book your next workout"
        : "Your completed bookings will appear here"}
    </Text>
    {tab === "upcoming" && (
      <TouchableOpacity
        onPress={onBrowse}
        style={[styles.browseBtn, { backgroundColor: theme.primary }]}
      >
        <Text style={[styles.browseBtnText, { color: theme.card }]}>
          Browse Gyms
        </Text>
      </TouchableOpacity>
    )}
  </View>
);

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1 },
  pageHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 16,
  },
  menuButton: {
    width: 56,
    height: 56,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  pageTitle: { fontSize: 27, fontWeight: "700" },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  errorText: { fontSize: 15, marginBottom: 16, textAlign: "center" },
  retryBtn: {
    backgroundColor: "#111",
    borderRadius: 8,
    paddingHorizontal: 24,
    paddingVertical: 10,
  },
  retryText: { color: "#fff", fontWeight: "600" },

  // Tab switcher
  tabSwitcher: {
    flexDirection: "row",
    borderWidth: 1,
    borderRadius: 22,
    marginHorizontal: 20,
    marginBottom: 16,
    padding: 5,
  },
  tabSwitcherItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 13,
    borderRadius: 16,
  },
  tabSwitcherText: { fontSize: 16, fontWeight: "600" },

  listContent: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    gap: 12,
    paddingBottom: 32,
  },

  // Card
  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  gymPhoto: {
    width: 76,
    height: 76,
    borderRadius: 20,
  },
  gymPhotoPlaceholder: {
    backgroundColor: "#f0f0f0",
    justifyContent: "center",
    alignItems: "center",
  },
  cardInfo: { flex: 1, gap: 3 },
  gymName: { fontSize: 18, fontWeight: "700", marginBottom: 2 },
  packageName: { fontSize: 14 },
  slotTime: { fontSize: 13 },

  statusBadge: {
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 7,
    alignSelf: "center",
  },
  statusText: { fontSize: 13, fontWeight: "600" },

  qrBtn: {
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 64,
  },
  qrBtnText: { fontSize: 16, fontWeight: "700", color: "#fff" },
  cardDetailsBtn: {
    borderWidth: 1,
    borderRadius: 16,
    minHeight: 60,
    justifyContent: "center",
    alignItems: "center",
  },
  cardDetailsBtnText: { fontSize: 16, fontWeight: "600" },
  qrAvailability: { fontSize: 13, textAlign: "center", marginTop: -3 },
  detailLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 11,
    gap: 12,
  },
  detailLabel: { fontSize: 15 },
  detailValue: {
    fontSize: 15,
    fontWeight: "500",
    textAlign: "right",
    flexShrink: 1,
  },

  // QR Modal
  qrModal: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 32,
  },
  qrModalClose: {
    position: "absolute",
    top: 52,
    right: 24,
    padding: 8,
  },
  qrModalTitle: {
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 6,
    textAlign: "center",
  },
  qrModalSub: { fontSize: 14, marginBottom: 40, textAlign: "center" },
  qrCodeWrapper: {
    padding: 24,
    backgroundColor: "#fff",
    borderRadius: 20,
    marginBottom: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  qrHint: { fontSize: 13, textAlign: "center", lineHeight: 20 },
  detailsBtn: {
    marginTop: 22,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 22,
    paddingVertical: 12,
  },
  detailsBtnText: { fontSize: 14, fontWeight: "600" },
  offlineNote: {
    fontSize: 12,
    lineHeight: 17,
    paddingHorizontal: 16,
    paddingBottom: 8,
  },

  // Empty
  emptyState: {
    alignItems: "center",
    paddingTop: 80,
    paddingHorizontal: 32,
  },
  emptyIcon: { fontSize: 48, marginBottom: 16 },
  emptyTitle: { fontSize: 18, fontWeight: "600", marginBottom: 8 },
  emptyMessage: {
    fontSize: 14,
    textAlign: "center",
    lineHeight: 21,
    marginBottom: 24,
  },
  browseBtn: {
    backgroundColor: "#111",
    borderRadius: 10,
    paddingHorizontal: 28,
    paddingVertical: 13,
  },
  browseBtnText: { color: "#fff", fontWeight: "600", fontSize: 15 },
});
