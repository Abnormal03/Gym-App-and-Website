// app/(drawer)/(tabs)/bookings.tsx
import {
  View,
  Text,
  FlatList,
  ScrollView,
  TouchableOpacity,
  Image,
  StyleSheet,
  RefreshControl,
  Modal,
  Pressable,
  Platform,
  useWindowDimensions,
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

const INITIAL_DESKTOP_ROWS = 5;
const DESKTOP_ROW_STEP = 10;
type BookingFilter = "all" | "upcoming" | "past" | "cancelled";

export default function BookingsScreen() {
  const { theme, mode } = useTheme();
  const { width } = useWindowDimensions();
  const isDesktop = Platform.OS === "web" && width >= 1100;
  const isDark = mode === "dark";
  const router = useRouter();
  const { upcoming, past: allPastBookings, loading, refreshing, error, onRefresh } =
    useMyBookings();
  const cancelled = allPastBookings.filter((booking) => booking.status === "cancelled");
  const past = allPastBookings.filter((booking) => booking.status !== "cancelled");

  const [activeTab, setActiveTab] = useState<BookingFilter>("upcoming");
  const [visibleCount, setVisibleCount] = useState(INITIAL_DESKTOP_ROWS);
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

  const switchTab = (tab: BookingFilter) => {
    setActiveTab(tab);
    setVisibleCount(INITIAL_DESKTOP_ROWS);
  };

  if (loading) {
    return (
      <SafeAreaView edges={["top"]} style={[styles.container, { backgroundColor: colors.bg }]}>
        <SkeletonCards theme={theme} rows={3} variant="booking" />
      </SafeAreaView>
    );
  }

  if (error && upcoming.length + allPastBookings.length === 0) {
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

  const selectedFilter =
    !isDesktop && activeTab === "all" ? "upcoming" : activeTab;
  const data =
    selectedFilter === "all"
      ? [...upcoming, ...allPastBookings].sort(
          (left, right) =>
            new Date(right.slotStart).getTime() -
            new Date(left.slotStart).getTime(),
        )
      : selectedFilter === "upcoming"
        ? upcoming
        : selectedFilter === "cancelled"
          ? cancelled
          : past;
  const visibleRows = data.slice(0, visibleCount);

  return (
    <SafeAreaView edges={["top"]} style={[styles.container, { backgroundColor: colors.bg }]}>
      <View style={[styles.bookingViewport, isDesktop && styles.desktopBookingViewport]}>
        {isDesktop ? (
          <Text style={[styles.desktopPageTitle, { color: theme.foreground }]}>My bookings</Text>
        ) : (
          <TabPageHeader title="My bookings" />
        )}

        {/* Tab Switcher */}
        <View
          style={[
            styles.tabSwitcher,
            isDesktop && styles.desktopTabSwitcher,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          {(["upcoming", "past", "cancelled"] as const).map((tab) => (
            <TouchableOpacity
              key={tab}
              onPress={() => switchTab(tab)}
              style={[
                styles.tabSwitcherItem,
                isDesktop && styles.desktopTabSwitcherItem,
                isDesktop && {
                  backgroundColor:
                    selectedFilter === tab ? colors.tabActive : colors.card,
                  borderColor:
                    selectedFilter === tab ? colors.tabActive : colors.border,
                },
                !isDesktop &&
                  selectedFilter === tab && {
                    backgroundColor: colors.tabActive,
                  },
              ]}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.tabSwitcherText,
                  isDesktop && styles.desktopTabSwitcherText,
                  !isDesktop && styles.mobileTabSwitcherText,
                  {
                    color: selectedFilter === tab ? "#FFFFFF" : colors.text,
                  },
                ]}
              >
                {tab === "upcoming"
                    ? isDesktop
                      ? `Upcoming ${upcoming.length}`
                      : `Upcoming (${upcoming.length})`
                    : tab === "past"
                      ? isDesktop
                        ? `Past ${past.length}`
                        : `Past (${past.length})`
                      : isDesktop
                        ? `Canceled ${cancelled.length}`
                        : `Canceled (${cancelled.length})`}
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

        {isDesktop ? (
          <ScrollView
            contentContainerStyle={styles.desktopListContent}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            showsVerticalScrollIndicator={false}
          >
            {data.length === 0 ? (
              <EmptyState
                tab={selectedFilter}
                onBrowse={() => router.push("/(drawer)/(tabs)/")}
                theme={theme}
                isDesktop
              />
            ) : (
              <>
                <View style={[styles.tableCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <View
                    style={[
                      styles.tableHeaderRow,
                      {
                        backgroundColor: isDark ? "#1B2331" : "#F4F6FB",
                        borderBottomColor: colors.border,
                      },
                    ]}
                  >
                    <Text style={[styles.tableHeaderCell, styles.colGym, { color: colors.muted }]}>GYM</Text>
                    <Text style={[styles.tableHeaderCell, styles.colDate, { color: colors.muted }]}>DATE</Text>
                    <Text style={[styles.tableHeaderCell, styles.colTime, { color: colors.muted }]}>TIME</Text>
                    <Text style={[styles.tableHeaderCell, styles.colPackage, { color: colors.muted }]}>PACKAGE</Text>
                    <Text style={[styles.tableHeaderCell, styles.colStatus, { color: colors.muted }]}>STATUS</Text>
                    <View style={styles.colAction} />
                  </View>

                  {visibleRows.map((booking, index) => (
                    <DesktopBookingRow
                      key={booking.id}
                      booking={booking}
                      last={index === visibleRows.length - 1}
                      isDark={isDark}
                      theme={theme}
                      onShowQR={() => setQrBooking(booking)}
                      onDetails={() => router.push(`/booking/details/${booking.id}`)}
                    />
                  ))}
                </View>

                <View style={styles.tableFooter}>
                  <Text style={[styles.showingText, { color: colors.muted }]}>
                    Showing {visibleRows.length} of {data.length}
                  </Text>
                  {visibleRows.length < data.length ? (
                    <TouchableOpacity
                      onPress={() => setVisibleCount((c) => c + DESKTOP_ROW_STEP)}
                      style={[styles.loadMoreBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
                    >
                      <Text style={[styles.loadMoreText, { color: colors.text }]}>Load more</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </>
            )}
          </ScrollView>
        ) : (
          <FlatList
            data={data}
            keyExtractor={(item) => item.id.toString()}
            contentContainerStyle={styles.listContent}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            ListEmptyComponent={
              <EmptyState
                tab={selectedFilter}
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
        )}
      </View>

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

// ─── Desktop Table Row ────────────────────────────────────────────────────────
function DesktopBookingRow({
  booking,
  last,
  isDark,
  theme,
  onShowQR,
  onDetails,
}: {
  booking: MyBooking;
  last: boolean;
  isDark: boolean;
  theme: ReturnType<typeof useTheme>["theme"];
  onShowQR: () => void;
  onDetails: () => void;
}) {
  const shortDate = new Date(booking.slotStart).toLocaleDateString("en-GB", {
    timeZone: "Africa/Addis_Ababa",
    weekday: "short",
    day: "numeric",
    month: "short",
  });

  const formatTime24 = (iso: string) =>
    new Date(iso).toLocaleTimeString("en-GB", {
      timeZone: "Africa/Addis_Ababa",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });

  const visitWindowEnded =
    booking.status === "confirmed" &&
    new Date(booking.slotEnd).getTime() < Date.now();

  const getBadge = () => {
    if (visitWindowEnded || booking.status === "expired") {
      return {
        label: "Expired",
        bg: isDark ? "#1E293B" : "#E6EDFF",
        text: isDark ? "#94A3B8" : "#475569",
      };
    }
    if (booking.status === "confirmed") {
      return {
        label: "Confirmed",
        bg: isDark ? "#063A2A" : "#DDF5E8",
        text: isDark ? "#57E6A3" : "#13734B",
      };
    }
    if (booking.status === "pending") {
      return {
        label: "Pending",
        bg: isDark ? "#3A2F1A" : "#FFF8E1",
        text: isDark ? "#FCD34D" : "#B45309",
      };
    }
    if (booking.status === "checked_in") {
      return {
        label: "Checked In",
        bg: isDark ? "#1B2A45" : "#E3F2FD",
        text: isDark ? "#60A5FA" : "#1565C0",
      };
    }
    if (booking.status === "payment_failed") {
      return {
        label: "Payment failed",
        bg: isDark ? "#4A1F1C" : "#FDECEC",
        text: isDark ? "#FF8278" : "#C62828",
      };
    }
    return {
      label: "Cancelled",
      bg: isDark ? "#4A1F1C" : "#FDECEC",
      text: isDark ? "#FF8278" : "#C62828",
    };
  };

  const badge = getBadge();
  const photoUri = booking.gym.photos?.[0];

  return (
    <View
      style={[
        styles.tableRow,
        !last && { borderBottomWidth: 1, borderBottomColor: theme.border },
      ]}
    >
      <View style={[styles.colGym, styles.rowGymCell]}>
        {photoUri ? (
          <Image source={{ uri: photoUri }} style={styles.rowThumb} />
        ) : (
          <View style={[styles.rowThumb, styles.rowThumbPlaceholder, { backgroundColor: theme.soft }]}>
            <MaterialIcons name="fitness-center" size={18} color={theme.primary} />
          </View>
        )}
        <View style={styles.rowGymInfo}>
          <Text numberOfLines={1} style={[styles.rowGymName, { color: theme.foreground }]}>
            {booking.gym.name}
          </Text>
          {booking.gym.address ? (
            <Text numberOfLines={1} style={[styles.rowGymAddr, { color: theme.muted }]}>
              {booking.gym.address}
            </Text>
          ) : null}
        </View>
      </View>

      <Text numberOfLines={1} style={[styles.colDate, styles.rowText, { color: theme.foreground }]}>
        {shortDate}
      </Text>

      <Text numberOfLines={1} style={[styles.colTime, styles.rowText, { color: theme.foreground }]}>
        {formatTime24(booking.slotStart)} – {formatTime24(booking.slotEnd)}
      </Text>

      <Text numberOfLines={1} style={[styles.colPackage, styles.rowText, { color: theme.foreground }]}>
        {booking.package?.name ?? booking.packageName ?? "Gym booking"}
      </Text>

      <View style={[styles.colStatus, { alignItems: "flex-start" }]}>
        <View style={[styles.rowStatusBadge, { backgroundColor: badge.bg }]}>
          <Text style={[styles.rowStatusText, { color: badge.text }]}>{badge.label}</Text>
        </View>
      </View>

      <View style={[styles.colAction, styles.rowActions]}>
        {booking.status === "confirmed" && !visitWindowEnded ? (
          <TouchableOpacity
            onPress={onShowQR}
            style={[styles.rowQrBtn, { backgroundColor: theme.soft }]}
          >
            <Text style={[styles.rowQrText, { color: theme.primary }]}>QR</Text>
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity onPress={onDetails} style={styles.rowDetailsBtn}>
          <Text style={[styles.rowDetailsText, { color: theme.foreground }]}>Details</Text>
        </TouchableOpacity>
      </View>
    </View>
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
  isDesktop = false,
}: {
  tab: BookingFilter;
  onBrowse: () => void;
  theme: ReturnType<typeof useTheme>["theme"];
  isDesktop?: boolean;
}) => (
  <View
    style={[
      styles.emptyState,
      isDesktop && styles.desktopEmptyState,
      isDesktop && { backgroundColor: theme.card, borderColor: theme.border },
    ]}
  >
    {isDesktop ? (
      <View style={[styles.desktopEmptyIcon, { backgroundColor: theme.soft }]}>
        <MaterialIcons
          name={tab === "cancelled" ? "event-busy" : tab === "past" ? "history" : "calendar-today"}
          size={28}
          color={theme.primary}
        />
      </View>
    ) : (
      <Text style={styles.emptyIcon}>{tab === "cancelled" ? "🚫" : tab === "past" ? "📋" : "📅"}</Text>
    )}
    <Text
      style={[
        styles.emptyTitle,
        isDesktop && styles.desktopEmptyTitle,
        { color: theme.foreground },
      ]}
    >
      {tab === "all"
        ? "No bookings yet"
        : tab === "upcoming"
          ? "No upcoming bookings"
          : tab === "cancelled"
            ? "No canceled bookings"
            : "No past bookings"}
    </Text>
    <Text
      style={[
        styles.emptyMessage,
        isDesktop && styles.desktopEmptyMessage,
        { color: theme.muted },
      ]}
    >
      {tab === "upcoming" || tab === "all"
        ? isDesktop
          ? "Find a gym and book your next workout."
          : "Find a gym and book your next workout"
        : tab === "cancelled"
          ? "Bookings you cancel will appear here."
          : isDesktop
            ? "Your completed bookings will appear here."
            : "Your completed bookings will appear here"}
    </Text>
    {(tab === "upcoming" || tab === "all") && (
      <TouchableOpacity
        onPress={onBrowse}
        style={[
          styles.browseBtn,
          isDesktop && styles.desktopBrowseBtn,
          { backgroundColor: theme.primary },
        ]}
      >
        <Text
          style={[
            styles.browseBtnText,
            isDesktop && styles.desktopBrowseBtnText,
            { color: "#FFFFFF" },
          ]}
        >
          {isDesktop ? "Browse gyms" : "Browse Gyms"}
        </Text>
      </TouchableOpacity>
    )}
  </View>
);

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1 },
  bookingViewport: { flex: 1, width: "100%" },
  desktopBookingViewport: {
    width: "100%",
    maxWidth: 1960,
    alignSelf: "center",
    paddingHorizontal: 32,
    paddingTop: 28,
  },
  desktopPageTitle: {
    fontSize: 32,
    lineHeight: 40,
    fontWeight: "800",
    letterSpacing: -0.5,
    marginBottom: 18,
  },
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
  desktopTabSwitcher: {
    alignSelf: "flex-start",
    width: 410,
    marginHorizontal: 0,
    marginBottom: 22,
    padding: 6,
    borderWidth: 1,
    borderRadius: 18,
    gap: 6,
  },
  tabSwitcherItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 13,
    borderRadius: 16,
  },
  desktopTabSwitcherItem: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    borderRadius: 13,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  tabSwitcherText: { fontSize: 16, fontWeight: "600" },
  desktopTabSwitcherText: { fontSize: 14 },
  mobileTabSwitcherText: { fontSize: 13 },

  listContent: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    gap: 12,
    paddingBottom: 32,
  },
  desktopListContent: { flexGrow: 1, paddingHorizontal: 0, paddingVertical: 0, paddingBottom: 64 },

  // Desktop single-column table
  tableCard: {
    borderWidth: 1,
    borderRadius: 16,
    overflow: "hidden",
  },
  tableHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 12,
  },
  tableHeaderCell: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.7,
    textTransform: "uppercase",
  },
  tableRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 14,
    gap: 12,
  },
  colGym: { flex: 2.4, minWidth: 0 },
  colDate: { flex: 1.0, minWidth: 0 },
  colTime: { flex: 1.1, minWidth: 0 },
  colPackage: { flex: 1.4, minWidth: 0 },
  colStatus: { flex: 1.0, minWidth: 0 },
  colAction: { flex: 0.9, minWidth: 0 },
  rowGymCell: { flexDirection: "row", alignItems: "center", gap: 12 },
  rowThumb: { width: 40, height: 40, borderRadius: 10 },
  rowThumbPlaceholder: { alignItems: "center", justifyContent: "center" },
  rowGymInfo: { flex: 1, minWidth: 0, gap: 2 },
  rowGymName: { fontSize: 14, fontWeight: "700" },
  rowGymAddr: { fontSize: 12 },
  rowText: { fontSize: 14 },
  rowStatusBadge: { borderRadius: 16, paddingHorizontal: 10, paddingVertical: 4 },
  rowStatusText: { fontSize: 12, fontWeight: "600" },
  rowActions: { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 10 },
  rowQrBtn: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
  rowQrText: { fontSize: 12, fontWeight: "700" },
  rowDetailsBtn: { paddingVertical: 4, paddingHorizontal: 4 },
  rowDetailsText: { fontSize: 14, fontWeight: "600" },
  tableFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 16,
  },
  showingText: { fontSize: 14 },
  loadMoreBtn: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  loadMoreText: { fontSize: 14, fontWeight: "600" },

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
  desktopEmptyState: {
    width: "100%",
    minHeight: 420,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 32,
    paddingVertical: 48,
    justifyContent: "center",
    gap: 0,
  },
  desktopEmptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  emptyIcon: { fontSize: 48, marginBottom: 16 },
  emptyTitle: { fontSize: 18, fontWeight: "600", marginBottom: 8 },
  desktopEmptyTitle: { fontSize: 20, lineHeight: 28, fontWeight: "700", marginBottom: 6 },
  emptyMessage: {
    fontSize: 14,
    textAlign: "center",
    lineHeight: 21,
    marginBottom: 24,
  },
  desktopEmptyMessage: { fontSize: 14, lineHeight: 20, marginBottom: 22 },
  browseBtn: {
    backgroundColor: "#111",
    borderRadius: 10,
    paddingHorizontal: 28,
    paddingVertical: 13,
  },
  desktopBrowseBtn: {
    minWidth: 148,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 22,
    paddingVertical: 12,
  },
  browseBtnText: { color: "#fff", fontWeight: "600", fontSize: 15 },
  desktopBrowseBtnText: { fontSize: 14, fontWeight: "600" },
});
