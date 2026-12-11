import { useMemo, useState } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "../../src/components/common/Button";
import { ScreenHeader } from "../../src/components/common/ScreenHeader";
import { useSessions } from "../../src/hooks/useSessions";
import { useTheme } from "../../src/hooks/useTheme";
import { ProviderSession } from "../../src/types/session.types";
import { SkeletonCards } from "../../src/components/gym/SkeletonLoading";
import { MaterialIcons } from "@expo/vector-icons";
import { MemberAccountShell } from "../../src/components/common/MemberAccountShell";

export default function SessionsScreen() {
  const { width } = useWindowDimensions();
  const desktopWeb = Platform.OS === "web" && width >= 1100;
  const { theme, mode } = useTheme();
  const {
    sessions,
    loading,
    refreshing,
    error,
    actionError,
    reviewing,
    refresh,
    submitReview,
  } = useSessions();
  const [reviewSession, setReviewSession] = useState<ProviderSession | null>(
    null,
  );
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [reviewedIds, setReviewedIds] = useState<number[]>([]);
  const [statusFilter, setStatusFilter] = useState<"SCHEDULED" | "COMPLETED" | "CANCELLED">("COMPLETED");
  const sortedSessions = useMemo(
    () =>
      [...sessions].sort(
        (a, b) =>
          new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime(),
      ).filter((session) => session.status === statusFilter),
    [sessions, statusFilter],
  );
  const scheduledCount = sessions.filter((session) => session.status === "SCHEDULED").length;
  const completedCount = sessions.filter((session) => session.status === "COMPLETED").length;

  const handleSubmitReview = async () => {
    if (!reviewSession) return;
    const sessionId = reviewSession.id;
    const success = await submitReview(sessionId, rating, comment);
    if (success) {
      setReviewedIds((ids) => [...ids, sessionId]);
      setReviewSession(null);
      setRating(5);
      setComment("");
    }
  };

  return (
    <MemberAccountShell section="sessions" title="My sessions" subtitle="Sessions with trainers, physiotherapists and consultants.">
    <SafeAreaView edges={["top"]} style={[styles.safe, { backgroundColor: theme.background }]}>
      <View style={[styles.screen, desktopWeb && styles.desktopScreen]}>
        {!desktopWeb ? <ScreenHeader title="My sessions" boxedBackButton /> : null}
        <View
          style={[
            styles.filterRow,
            desktopWeb && styles.desktopFilterRow,
            desktopWeb && { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
        {(["SCHEDULED", "COMPLETED", "CANCELLED"] as const).map((status) => {
            const selected = statusFilter === status;
            return (
              <TouchableOpacity
                key={status}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setStatusFilter(status)}
                style={[
                  styles.filterChip,
                  desktopWeb && styles.desktopFilterChip,
                  { borderColor: selected ? theme.primary : theme.border, backgroundColor: selected ? theme.primary : theme.card },
                ]}
              >
                <Text style={{ color: selected ? "#FFFFFF" : theme.foreground, fontWeight: "500", fontSize: 13 }}>
                  {status === "SCHEDULED" ? `Scheduled ${scheduledCount}` : status === "COMPLETED" ? `Completed ${completedCount}` : "Canceled"}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        {loading ? (
          <SkeletonCards theme={theme} rows={3} variant="session" />
        ) : error && sessions.length === 0 ? (
          <View style={styles.centered}>
            <Text style={{ color: theme.error, textAlign: "center" }}>
              {error}
            </Text>
            <Button mode={mode} title="Retry" onPress={() => void refresh()} />
          </View>
        ) : desktopWeb ? (
          <View
            style={[
              styles.desktopTable,
              { height: Math.min(46 + Math.max(sortedSessions.length, 2) * 64, 560) },
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            <View style={[styles.desktopTableHeader, { backgroundColor: theme.background, borderBottomColor: theme.border }]}>
              <Text style={[styles.desktopHeaderText, styles.desktopProviderColumn, { color: theme.muted }]}>PROVIDER</Text>
              <Text style={[styles.desktopHeaderText, styles.desktopGymColumn, { color: theme.muted }]}>GYM AND PASS</Text>
              <Text style={[styles.desktopHeaderText, styles.desktopDateColumn, { color: theme.muted }]}>DATE</Text>
              <Text style={[styles.desktopHeaderText, styles.desktopTimeColumn, { color: theme.muted }]}>TIME</Text>
              <Text style={[styles.desktopHeaderText, styles.desktopStatusColumn, { color: theme.muted }]}>STATUS</Text>
            </View>
            <FlatList
              style={styles.desktopTableList}
              data={sortedSessions}
              keyExtractor={(item) => item.id.toString()}
              refreshControl={
                <RefreshControl refreshing={refreshing} onRefresh={refresh} />
              }
              ListHeaderComponent={error ? (
                <Text style={{ color: theme.muted, padding: 12 }}>
                  Showing saved sessions. Reconnect to refresh.
                </Text>
              ) : null}
              ListEmptyComponent={
                <Text style={[styles.empty, { color: theme.muted }]}>
                  {statusFilter === "SCHEDULED" ? "No scheduled sessions." : statusFilter === "COMPLETED" ? "No completed sessions yet." : "No canceled sessions."}
                </Text>
              }
              renderItem={({ item, index }) => (
                <View
                  style={[
                    styles.desktopSessionRow,
                    index < sortedSessions.length - 1 && {
                      borderBottomColor: theme.border,
                      borderBottomWidth: StyleSheet.hairlineWidth,
                    },
                  ]}
                >
                  <View style={[styles.desktopProviderColumn, styles.desktopProviderCell]}>
                    <View style={[styles.desktopAvatar, { backgroundColor: `${theme.primary}18` }]}>
                      <Text style={[styles.avatarText, { color: theme.primary }]}>{initials(item.provider?.name)}</Text>
                    </View>
                    <Text numberOfLines={1} style={[styles.desktopProviderName, { color: theme.foreground }]}>
                      {item.provider?.name ?? "Provider session"}
                    </Text>
                  </View>
                  <Text numberOfLines={1} style={[styles.desktopGymColumn, styles.desktopCellText, { color: theme.foreground }]}>
                    {item.booking?.gym.name ?? "Gym"} · {item.booking?.package.name ?? "Session"}
                  </Text>
                  <Text numberOfLines={1} style={[styles.desktopDateColumn, styles.desktopCellText, { color: theme.foreground }]}>
                    {formatDate(item.startsAt)}
                  </Text>
                  <Text numberOfLines={1} style={[styles.desktopTimeColumn, styles.desktopCellText, { color: theme.muted }]}>
                    {formatTime(item.startsAt)} – {formatTime(item.endsAt)}
                  </Text>
                  <View style={[styles.desktopStatusColumn, styles.desktopStatusCell]}>
                    <Text style={[styles.statusPill, { color: item.status === "SCHEDULED" ? theme.primary : theme.muted, backgroundColor: item.status === "SCHEDULED" ? `${theme.primary}18` : theme.input }]}>
                      {item.status === "SCHEDULED" ? "Scheduled" : item.status === "COMPLETED" ? "Completed" : "Canceled"}
                    </Text>
                  </View>
                </View>
              )}
            />
          </View>
        ) : (
          <FlatList
            data={sortedSessions}
            keyExtractor={(item) => item.id.toString()}
            contentContainerStyle={styles.list}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={refresh} />
            }
            ListEmptyComponent={
              <Text style={[styles.empty, { color: theme.muted }]}>
                {statusFilter === "SCHEDULED" ? "No scheduled sessions." : statusFilter === "COMPLETED" ? "No completed sessions yet." : "No canceled sessions."}
              </Text>
            }
            ListHeaderComponent={error ? <Text style={{ color: theme.muted, paddingBottom: 4 }}>Showing saved sessions. Reconnect to refresh.</Text> : null}
            renderItem={({ item, index }) => {
              const canReview =
                item.status === "COMPLETED" &&
                !item.review && !reviewedIds.includes(item.id);
              const previousItem = sortedSessions[index - 1];
              const showDate = !previousItem || formatDate(previousItem.startsAt) !== formatDate(item.startsAt);
              const reviewed = Boolean(item.review || reviewedIds.includes(item.id));
              const reviewRating = item.review?.rating ?? 5;
              return (
                <View style={styles.itemGroup}>
                  {showDate && <Text style={styles.dateHeading}>{formatDate(item.startsAt).toUpperCase()}</Text>}
                  <View
                    style={[
                      styles.card,
                      { backgroundColor: theme.card, borderColor: theme.border },
                    ]}
                  >
                  <View style={styles.sessionMain}>
                    <View style={[styles.avatar, { backgroundColor: `${theme.primary}18` }]}>
                      <Text style={[styles.avatarText, { color: theme.primary }]}>{initials(item.provider?.name)}</Text>
                    </View>
                    <View style={styles.sessionInfo}>
                      <View style={styles.nameAndStatus}>
                        <Text style={[styles.provider, { color: theme.foreground }]} numberOfLines={1}>{item.provider?.name ?? "Provider session"}</Text>
                        <Text style={[styles.statusPill, { color: item.status === "SCHEDULED" ? theme.primary : theme.muted, backgroundColor: item.status === "SCHEDULED" ? `${theme.primary}18` : theme.input }]}>{item.status === "SCHEDULED" ? "Scheduled" : item.status === "COMPLETED" ? "Completed" : "Canceled"}</Text>
                      </View>
                      <Text style={[styles.context, { color: theme.muted }]}>{item.booking?.gym.name ?? "Gym"} · {item.booking?.package.name ?? "Session"}</Text>
                    </View>
                  </View>
                  <View style={styles.timeRow}>
                    <MaterialIcons name="schedule" size={21} color={theme.muted} />
                    <Text style={[styles.timeText, { color: theme.muted }]}>{formatTime(item.startsAt)} – {formatTime(item.endsAt)}</Text>
                  </View>
                  {canReview ? (
                    <Button
                      mode={mode}
                      title="Leave a rating"
                      onPress={() => setReviewSession(item)}
                    />
                  ) : reviewed ? (
                    <View style={[styles.reviewSummary, { borderTopColor: theme.border }]}>
                      <View style={styles.reviewStars}>
                        {[1, 2, 3, 4, 5].map((star) => (
                          <MaterialIcons key={star} name={star <= reviewRating ? "star" : "star-border"} size={16} color="#B7791F" />
                        ))}
                      </View>
                      <Text style={[styles.reviewScore, { color: theme.foreground }]}>{reviewRating} / 5</Text>
                      <Text style={[styles.reviewedLabel, { color: theme.muted }]}>Reviewed</Text>
                    </View>
                  ) : null}
                  </View>
                </View>
              );
            }}
          />
        )}
        {actionError && (
          <Text style={[styles.actionError, { color: theme.error }]}>
            {actionError}
          </Text>
        )}
      </View>

      <Modal
        visible={reviewSession !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setReviewSession(null)}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <ScrollView
            contentContainerStyle={styles.modalScrollContent}
            keyboardShouldPersistTaps="handled"
          >
            <View
              style={[
                styles.modal,
                { backgroundColor: theme.card, borderColor: theme.border },
              ]}
            >
            <Text style={[styles.modalTitle, { color: theme.foreground }]}>
              Review {reviewSession?.provider?.name ?? "session"}
            </Text>
            <View style={styles.ratingRow}>
              {[1, 2, 3, 4, 5].map((value) => (
                <Pressable
                  key={value}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: rating === value }}
                  accessibilityLabel={`${value} star${value === 1 ? "" : "s"}`}
                  onPress={() => setRating(value)}
                >
                  <Text
                    style={{
                      color: value <= rating ? theme.primary : theme.subtle,
                      fontSize: 30,
                    }}
                  >
                    ★
                  </Text>
                </Pressable>
              ))}
            </View>
            <TextInput
              accessibilityLabel="Review comment"
              value={comment}
              onChangeText={setComment}
              maxLength={500}
              multiline
              placeholder="Share a comment (optional)"
              placeholderTextColor={theme.muted}
              style={[
                styles.comment,
                {
                  color: theme.foreground,
                  backgroundColor: theme.input,
                  borderColor: theme.border,
                },
              ]}
            />
            <Button
              mode={mode}
              title="Submit review"
              onPress={handleSubmitReview}
              loading={reviewing}
              disabled={!reviewSession}
            />
            <TouchableOpacity
              onPress={() => setReviewSession(null)}
              disabled={reviewing}
              style={styles.cancel}
            >
              <Text style={{ color: theme.muted }}>Not now</Text>
            </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
    </MemberAccountShell>
  );
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", {
    timeZone: "Africa/Addis_Ababa",
    weekday: "short",
    month: "short",
    day: "numeric",
  });

const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-US", {
    timeZone: "Africa/Addis_Ababa",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });

const initials = (name?: string) => name?.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "?";

const styles = StyleSheet.create({
  safe: { flex: 1 },
  screen: { flex: 1, width: "100%", maxWidth: 640, alignSelf: "center" },
  desktopScreen: { maxWidth: "100%", alignSelf: "stretch" },
  centered: { flex: 1, justifyContent: "center", alignItems: "center", gap: 16, padding: 24 },
  list: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32, gap: 16, flexGrow: 1 },
  itemGroup: { gap: 10 },
  filterRow: { flexDirection: "row", gap: 8, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  filterChip: { borderWidth: 1, borderRadius: 28, paddingHorizontal: 14, paddingVertical: 11 },
  desktopFilterRow: { alignSelf: "flex-start", borderWidth: 1, borderRadius: 16, padding: 4, marginBottom: 20, marginHorizontal: 0, gap: 4 },
  desktopFilterChip: { borderRadius: 12, paddingHorizontal: 18, paddingVertical: 9 },
  desktopTable: { minHeight: 0, borderWidth: 1, borderRadius: 16, overflow: "hidden" },
  desktopTableHeader: { minHeight: 46, flexDirection: "row", alignItems: "center", paddingHorizontal: 24, gap: 12, borderBottomWidth: 1 },
  desktopHeaderText: { fontSize: 13, fontWeight: "700", letterSpacing: 0.5 },
  desktopProviderColumn: { flex: 1.15, minWidth: 0 },
  desktopGymColumn: { flex: 1.3, minWidth: 0 },
  desktopDateColumn: { flex: 0.75, minWidth: 0 },
  desktopTimeColumn: { flex: 0.85, minWidth: 0 },
  desktopStatusColumn: { flex: 0.7, minWidth: 0 },
  desktopTableList: { flex: 1, minHeight: 0 },
  desktopSessionRow: { minHeight: 64, flexDirection: "row", alignItems: "center", paddingHorizontal: 24, paddingVertical: 10, gap: 12 },
  desktopProviderCell: { flexDirection: "row", alignItems: "center", gap: 12 },
  desktopAvatar: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  desktopProviderName: { flex: 1, fontSize: 15, fontWeight: "600" },
  desktopCellText: { fontSize: 14 },
  desktopStatusCell: { alignItems: "flex-start" },
  empty: { textAlign: "center", marginTop: 80, lineHeight: 22 },
  card: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 10 },
  dateHeading: { color: "#647084", fontSize: 13, fontWeight: "700", letterSpacing: 1 },
  sessionMain: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 14, fontWeight: "700" },
  sessionInfo: { flex: 1, gap: 4 },
  nameAndStatus: { flexDirection: "row", alignItems: "center", gap: 6 },
  provider: { flex: 1, fontSize: 16, fontWeight: "600" },
  statusPill: { overflow: "hidden", borderRadius: 13, paddingHorizontal: 10, paddingVertical: 5, fontSize: 11, fontWeight: "600" },
  context: { fontSize: 13, lineHeight: 18 },
  timeRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  timeText: { fontSize: 13 },
  reviewSummary: { flexDirection: "row", alignItems: "center", gap: 8, borderTopWidth: 1, paddingTop: 10, marginTop: 2 },
  reviewStars: { flexDirection: "row", gap: 1 },
  reviewScore: { fontSize: 13, fontWeight: "600" },
  reviewedLabel: { fontSize: 13 },
  actionError: { margin: 16 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  modalScrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 20,
  },
  modal: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    borderWidth: 1,
    borderRadius: 18,
    padding: 20,
    gap: 16,
  },
  modalTitle: { fontSize: 20, fontWeight: "700", textAlign: "center" },
  ratingRow: { flexDirection: "row", justifyContent: "center", gap: 8 },
  comment: {
    minHeight: 100,
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    textAlignVertical: "top",
  },
  cancel: { alignItems: "center", padding: 10 },
});
