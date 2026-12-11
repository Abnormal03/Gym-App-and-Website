import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { useTheme } from "../../../../src/hooks/useTheme";
import { TabPageHeader } from "../../../../src/components/common/TabPageHeader";
import { communityService } from "../../../../src/services/community.service";
import { imageUploadServices } from "../../../../src/services/imageUpload.service";
import { CommunityComment, CommunityPost } from "../../../../src/types/community.types";
import { useAuthStore } from "../../../../src/store/auth.store";
import { getUserErrorMessage } from "../../../../src/utils/apiError";

function formatPostDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const datePart = date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  const timePart = date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return `${datePart} · ${timePart}`;
}

type ConfirmState = {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => Promise<void>;
} | null;

type ReportState = {
  kind: "post" | "comment";
  id: number;
} | null;

export default function FeedScreen() {
  const { theme } = useTheme();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = Platform.OS === "web" && width >= 1100;
  const user = useAuthStore((state) => state.user);

  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState<{ kind: "info" | "error"; text: string } | null>(null);
  const [postFilter, setPostFilter] = useState<"all" | "mine">("all");

  // Comments state
  const [expandedPost, setExpandedPost] = useState<number | null>(null);
  const [comments, setComments] = useState<CommunityComment[]>([]);
  const [commentDraft, setCommentDraft] = useState("");
  const [commentBusy, setCommentBusy] = useState(false);

  // Desktop inline composer state
  const [editingPostId, setEditingPostId] = useState<number | null>(null);
  const [draftText, setDraftText] = useState("");
  const [draftExistingUrls, setDraftExistingUrls] = useState<string[]>([]);
  const [draftNewImages, setDraftNewImages] = useState<ImagePicker.ImagePickerAsset[]>([]);
  const [composerFocused, setComposerFocused] = useState(false);
  const [composerSaving, setComposerSaving] = useState(false);
  const [composerFeedback, setComposerFeedback] = useState("");

  // Web-compatible modal states
  const [confirmModal, setConfirmModal] = useState<ConfirmState>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [reportModal, setReportModal] = useState<ReportState>(null);
  const [reportBusy, setReportBusy] = useState(false);

  const userInitial = user?.name?.trim().slice(0, 1).toUpperCase() || "M";

  const showFeedback = (kind: "info" | "error", text: string, title?: string) => {
    if (Platform.OS !== "web" && title) {
      Alert.alert(title, text);
      return;
    }
    setBanner({ kind, text });
  };

  const load = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const page = await communityService.posts(undefined);
      setPosts(page.posts);
      setCursor(page.nextCursor);
    } catch (e) {
      setError(getUserErrorMessage(e, "The community feed could not be loaded. Please try again."));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const filteredPosts = useMemo(() => {
    if (postFilter === "mine") {
      return posts.filter((p) => p.isMine || p.author.id === user?.id);
    }
    return posts;
  }, [posts, postFilter, user?.id]);

  const resetComposer = () => {
    setEditingPostId(null);
    setDraftText("");
    setDraftExistingUrls([]);
    setDraftNewImages([]);
    setComposerFeedback("");
  };

  const editPost = (post: CommunityPost) => {
    if (isDesktop) {
      setEditingPostId(post.id);
      setDraftText(post.text);
      setDraftExistingUrls(post.images.map((image) => image.url));
      setDraftNewImages([]);
      setComposerFeedback("");
      return;
    }
    router.push({
      pathname: "/(app)/(drawer)/(tabs)/feed/new",
      params: {
        editPostId: String(post.id),
        text: post.text,
        imageUrls: JSON.stringify(post.images.map((image) => image.url)),
      },
    });
  };

  const pickImages = async () => {
    const remaining = Math.max(0, 4 - draftExistingUrls.length - draftNewImages.length);
    if (!remaining) {
      setComposerFeedback("You can add up to four photos.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 0.82,
      preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
    });
    if (!result.canceled) {
      setDraftNewImages((current) => [...current, ...result.assets].slice(0, remaining));
      setComposerFeedback("");
    }
  };

  const publishFromComposer = async () => {
    if (!draftText.trim()) {
      setComposerFeedback("Write something before publishing your post.");
      return;
    }
    setComposerSaving(true);
    setComposerFeedback("");
    try {
      const uploaded = await Promise.all(
        draftNewImages.map((image, index) =>
          imageUploadServices.uploadImage({
            uri: image.uri,
            name: image.fileName || `community-${Date.now()}-${index}.jpg`,
            type: image.mimeType || "image/jpeg",
            file: image.file,
          }),
        ),
      );
      const allUrls = [...draftExistingUrls, ...uploaded];
      if (editingPostId) {
        const { post } = await communityService.updatePost(editingPostId, draftText, allUrls);
        setPosts((current) => current.map((item) => (item.id === editingPostId ? post : item)));
      } else {
        const { post } = await communityService.createPost(draftText, allUrls);
        setPosts((current) => [post, ...current]);
      }
      resetComposer();
    } catch (e) {
      setComposerFeedback(`Your post could not be ${editingPostId ? "updated" : "shared"}. ${getUserErrorMessage(e, "Please try again.")}`);
    } finally {
      setComposerSaving(false);
    }
  };

  const toggleLike = async (post: CommunityPost) => {
    try {
      const result = await communityService.like(post.id);
      setPosts((current) =>
        current.map((item) =>
          item.id === post.id ? { ...item, likedByMe: result.liked, likeCount: result.likeCount } : item,
        ),
      );
    } catch (e) {
      showFeedback("error", getUserErrorMessage(e, "Your like could not be updated. Please try again."), "Could not update like");
    }
  };

  const toggleComments = async (postId: number) => {
    if (expandedPost === postId) {
      setExpandedPost(null);
      return;
    }
    setExpandedPost(postId);
    setComments([]);
    try {
      const page = await communityService.comments(postId);
      setComments(page.comments);
    } catch (e) {
      showFeedback("error", getUserErrorMessage(e, "Comments could not be loaded. Please try again."), "Could not load comments");
    }
  };

  const sendComment = async (postId: number) => {
    if (!commentDraft.trim()) return;
    setCommentBusy(true);
    try {
      const { comment } = await communityService.createComment(postId, commentDraft);
      setComments((current) => [...current, comment]);
      setPosts((current) =>
        current.map((post) => (post.id === postId ? { ...post, commentCount: post.commentCount + 1 } : post)),
      );
      setCommentDraft("");
    } catch (e) {
      showFeedback("error", getUserErrorMessage(e, "Your comment could not be added. Please try again."), "Could not add comment");
    } finally {
      setCommentBusy(false);
    }
  };

  const requestDeletePost = (post: CommunityPost) => {
    setConfirmModal({
      title: "Delete post?",
      message: "This removes your post from the community.",
      confirmLabel: "Delete",
      onConfirm: async () => {
        await communityService.deletePost(post.id);
        setPosts((current) => current.filter((item) => item.id !== post.id));
        if (editingPostId === post.id) resetComposer();
      },
    });
  };

  const requestDeleteComment = (comment: CommunityComment) => {
    setConfirmModal({
      title: "Delete comment?",
      message: "This removes your comment.",
      confirmLabel: "Delete",
      onConfirm: async () => {
        await communityService.deleteComment(comment.id);
        setComments((current) => current.filter((item) => item.id !== comment.id));
        setPosts((current) =>
          current.map((post) =>
            post.id === expandedPost ? { ...post, commentCount: Math.max(0, post.commentCount - 1) } : post,
          ),
        );
      },
    });
  };

  const runConfirm = async () => {
    if (!confirmModal || confirmBusy) return;
    setConfirmBusy(true);
    try {
      await confirmModal.onConfirm();
      setConfirmModal(null);
    } catch (e) {
      setConfirmModal(null);
      showFeedback("error", getUserErrorMessage(e, "The content could not be deleted. Please try again."), "Could not delete");
    } finally {
      setConfirmBusy(false);
    }
  };

  const submitReport = async (reason: "SPAM" | "INAPPROPRIATE" | "OTHER") => {
    if (!reportModal || reportBusy) return;
    setReportBusy(true);
    try {
      if (reportModal.kind === "post") {
        await communityService.reportPost(reportModal.id, reason);
      } else {
        await communityService.reportComment(reportModal.id, reason);
      }
      setReportModal(null);
      showFeedback("info", "The admin team will review this content.", "Reported");
    } catch (e) {
      setReportModal(null);
      showFeedback("error", getUserErrorMessage(e, "The content could not be reported. Please try again."), "Could not report");
    } finally {
      setReportBusy(false);
    }
  };

  const loadMore = async () => {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await communityService.posts(cursor);
      setPosts((current) => [...current, ...page.posts]);
      setCursor(page.nextCursor);
    } catch (e) {
      showFeedback("error", getUserErrorMessage(e, "More posts could not be loaded. Please try again."), "Could not load more");
    } finally {
      setLoadingMore(false);
    }
  };

  const renderPost = ({ item }: { item: CommunityPost }) => {
    const isOwn = item.isMine || item.author.id === user?.id;
    const authorInitial = item.author.name?.trim().slice(0, 1).toUpperCase() || "M";
    const commentText = `${item.commentCount} ${item.commentCount === 1 ? "comment" : "comments"}`;

    return (
      <View style={[styles.post, isDesktop && styles.desktopPost, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <View style={styles.postHeader}>
          <View style={[styles.avatar, { backgroundColor: theme.soft }]}>
            {item.author.photoUrl ? (
              <Image source={{ uri: item.author.photoUrl }} style={styles.avatarImage} />
            ) : (
              <Text style={{ color: theme.primary, fontWeight: "700" }}>{authorInitial}</Text>
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.name, { color: theme.foreground }]}>{item.author.name}</Text>
            <Text style={[styles.date, { color: theme.muted }]}>{formatPostDate(item.createdAt)}</Text>
          </View>
          {isOwn ? (
            <View style={styles.ownerActions}>
              <Pressable onPress={() => editPost(item)} accessibilityLabel="Edit your post" hitSlop={6}>
                <MaterialIcons name="edit" size={18} color={theme.muted} />
              </Pressable>
              <Pressable onPress={() => requestDeletePost(item)} accessibilityLabel="Delete your post" hitSlop={6}>
                <MaterialIcons name="delete-outline" size={20} color={theme.muted} />
              </Pressable>
            </View>
          ) : (
            <Pressable onPress={() => setReportModal({ kind: "post", id: item.id })} accessibilityLabel="Report post" hitSlop={6}>
              <MaterialIcons name="flag" size={19} color={theme.muted} />
            </Pressable>
          )}
        </View>

        <Text style={[styles.postText, { color: theme.foreground }]}>{item.text}</Text>

        {item.images.length > 0 ? (
          <View style={isDesktop && item.images.length > 1 ? styles.desktopImageGrid : undefined}>
            {item.images.map((image) => (
              <Image
                key={image.url}
                source={{ uri: image.url }}
                style={[
                  styles.postImage,
                  isDesktop && (item.images.length > 1 ? styles.desktopPostImageHalf : styles.desktopPostImage),
                ]}
                resizeMode="cover"
              />
            ))}
          </View>
        ) : null}

        <View style={[styles.actions, { borderTopColor: theme.border }]}>
          <Pressable
            onPress={() => void toggleLike(item)}
            style={styles.action}
            accessibilityRole="button"
            accessibilityLabel={item.likedByMe ? "Unlike post" : "Like post"}
          >
            <MaterialIcons
              name={item.likedByMe ? "favorite" : "favorite-border"}
              size={19}
              color={item.likedByMe ? theme.primary : theme.muted}
            />
            <Text style={[styles.actionText, { color: item.likedByMe ? theme.primary : theme.muted, fontWeight: item.likedByMe ? "600" : "400" }]}>
              {item.likeCount}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => void toggleComments(item.id)}
            style={styles.action}
            accessibilityRole="button"
            accessibilityLabel="Show comments"
          >
            <MaterialIcons name="chat-bubble-outline" size={19} color={theme.muted} />
            <Text style={[styles.actionText, { color: theme.muted }]}>{commentText}</Text>
          </Pressable>
        </View>

        {expandedPost === item.id && (
          <View style={[styles.comments, { borderTopColor: theme.border }]}>
            {comments.map((comment) => {
              const ownComment = comment.isMine || comment.author.id === user?.id;
              return (
                <View key={comment.id} style={styles.comment}>
                  <Text style={[styles.commentName, { color: theme.foreground }]}>{comment.author.name}</Text>
                  <Text style={{ color: theme.foreground, flex: 1, fontSize: 13 }}>{comment.text}</Text>
                  <Pressable
                    onPress={() =>
                      ownComment
                        ? requestDeleteComment(comment)
                        : setReportModal({ kind: "comment", id: comment.id })
                    }
                    accessibilityRole="button"
                    accessibilityLabel={ownComment ? "Delete comment" : "Report comment"}
                    hitSlop={6}
                  >
                    <MaterialIcons name={ownComment ? "delete-outline" : "flag"} size={17} color={theme.muted} />
                  </Pressable>
                </View>
              );
            })}
            {!comments.length && <Text style={{ color: theme.muted, paddingVertical: 8, fontSize: 13 }}>No comments yet.</Text>}
            <View style={styles.commentInputRow}>
              <TextInput
                value={commentDraft}
                onChangeText={setCommentDraft}
                placeholder="Write a comment"
                placeholderTextColor={theme.muted}
                style={[styles.commentInput, { color: theme.foreground, borderColor: theme.border }]}
                maxLength={1000}
              />
              <Pressable
                disabled={commentBusy || !commentDraft.trim()}
                onPress={() => void sendComment(item.id)}
                style={[styles.send, { backgroundColor: theme.primary, opacity: commentBusy || !commentDraft.trim() ? 0.5 : 1 }]}
              >
                <MaterialIcons name="send" size={18} color="#fff" />
              </Pressable>
            </View>
          </View>
        )}
      </View>
    );
  };

  const modals = (
    <>
      <Modal
        visible={Boolean(confirmModal)}
        transparent
        animationType="fade"
        onRequestClose={() => !confirmBusy && setConfirmModal(null)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => !confirmBusy && setConfirmModal(null)}>
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}
          >
            <Text style={[styles.modalTitle, { color: theme.foreground }]}>{confirmModal?.title}</Text>
            <Text style={[styles.modalBody, { color: theme.muted }]}>{confirmModal?.message}</Text>
            <View style={styles.modalActions}>
              <Pressable
                disabled={confirmBusy}
                onPress={() => setConfirmModal(null)}
                style={[styles.modalBtn, { borderColor: theme.border, borderWidth: 1 }]}
              >
                <Text style={{ color: theme.foreground, fontWeight: "600" }}>Cancel</Text>
              </Pressable>
              <Pressable
                disabled={confirmBusy}
                onPress={() => void runConfirm()}
                style={[styles.modalBtn, { backgroundColor: theme.error, opacity: confirmBusy ? 0.65 : 1 }]}
              >
                {confirmBusy ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={{ color: "#fff", fontWeight: "700" }}>{confirmModal?.confirmLabel || "Confirm"}</Text>
                )}
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={Boolean(reportModal)}
        transparent
        animationType="fade"
        onRequestClose={() => !reportBusy && setReportModal(null)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => !reportBusy && setReportModal(null)}>
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}
          >
            <Text style={[styles.modalTitle, { color: theme.foreground }]}>
              {reportModal?.kind === "comment" ? "Report comment" : "Report post"}
            </Text>
            <Text style={[styles.modalBody, { color: theme.muted }]}>
              Choose a reason so our moderation team can review it.
            </Text>
            <View style={styles.reportOptions}>
              {[
                { reason: "SPAM" as const, label: "Spam or promotion" },
                { reason: "INAPPROPRIATE" as const, label: "Inappropriate content" },
                { reason: "OTHER" as const, label: "Other issue" },
              ].map((opt) => (
                <Pressable
                  key={opt.reason}
                  disabled={reportBusy}
                  onPress={() => void submitReport(opt.reason)}
                  style={[styles.reportOptionBtn, { borderColor: theme.border, backgroundColor: theme.background }]}
                >
                  <Text style={{ color: theme.foreground, fontWeight: "600", fontSize: 14 }}>{opt.label}</Text>
                  <MaterialIcons name="chevron-right" size={18} color={theme.muted} />
                </Pressable>
              ))}
            </View>
            <Pressable
              disabled={reportBusy}
              onPress={() => setReportModal(null)}
              style={[styles.modalCancelWide, { borderColor: theme.border }]}
            >
              <Text style={{ color: theme.muted, fontWeight: "600" }}>Cancel</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );

  if (isDesktop) {
    const canSubmit = Boolean(draftText.trim()) && !composerSaving;
    const totalImages = draftExistingUrls.length + draftNewImages.length;

    return (
      <SafeAreaView edges={["top"]} style={[styles.safe, { backgroundColor: theme.background }]}>
        <ScrollView
          contentContainerStyle={styles.desktopScroll}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={theme.primary} />}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.desktopColumns}>
            {/* Left column: Inline New/Edit post composer */}
            <View style={[styles.composerCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <View style={styles.composerHeader}>
                <Text style={[styles.composerTitle, { color: theme.foreground }]}>
                  {editingPostId ? "Edit post" : "New post"}
                </Text>
                <View style={styles.composerHeaderActions}>
                  {editingPostId ? (
                    <Pressable onPress={resetComposer} disabled={composerSaving} style={styles.cancelEditBtn}>
                      <Text style={{ color: theme.muted, fontSize: 13, fontWeight: "600" }}>Cancel</Text>
                    </Pressable>
                  ) : null}
                  <Pressable
                    disabled={!canSubmit}
                    onPress={() => void publishFromComposer()}
                    style={[
                      styles.composerSubmitBtn,
                      {
                        backgroundColor: theme.primary,
                        opacity: canSubmit ? 1 : 0.45,
                      },
                    ]}
                  >
                    {composerSaving ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Text style={styles.composerSubmitText}>{editingPostId ? "Save" : "Post"}</Text>
                    )}
                  </Pressable>
                </View>
              </View>

              <View style={styles.composerIdentity}>
                <View style={[styles.avatar, { backgroundColor: theme.soft }]}>
                  {user?.photoUrl ? (
                    <Image source={{ uri: user.photoUrl }} style={styles.avatarImage} />
                  ) : (
                    <Text style={{ color: theme.primary, fontWeight: "700" }}>{userInitial}</Text>
                  )}
                </View>
                <View>
                  <Text style={[styles.name, { color: theme.foreground }]}>{user?.name || "Member"}</Text>
                  <Text style={{ color: theme.primary, fontSize: 12, fontWeight: "500", marginTop: 1 }}>
                    Community post
                  </Text>
                </View>
              </View>

              <TextInput
                multiline
                value={draftText}
                onFocus={() => setComposerFocused(true)}
                onBlur={() => setComposerFocused(false)}
                onChangeText={(value) => {
                  setDraftText(value);
                  setComposerFeedback("");
                }}
                placeholder="How was your session?"
                placeholderTextColor={theme.muted}
                maxLength={2000}
                textAlignVertical="top"
                style={[
                  styles.composerInput,
                  {
                    backgroundColor: theme.background,
                    borderColor: composerFocused || editingPostId ? theme.primary : theme.border,
                    color: theme.foreground,
                  },
                ]}
              />
              <Text style={[styles.composerCounter, { color: theme.muted }]}>{draftText.length} / 2000</Text>

              <Text style={[styles.composerPhotosLabel, { color: theme.muted }]}>PHOTOS</Text>
              <View style={styles.composerPhotoRow}>
                {draftExistingUrls.map((url) => (
                  <View key={url} style={styles.composerThumbWrap}>
                    <Image source={{ uri: url }} style={styles.composerThumb} />
                    <Pressable
                      onPress={() => setDraftExistingUrls((cur) => cur.filter((u) => u !== url))}
                      style={styles.composerRemovePhoto}
                      accessibilityLabel="Remove photo"
                    >
                      <MaterialIcons name="close" size={14} color="#fff" />
                    </Pressable>
                  </View>
                ))}
                {draftNewImages.map((image, index) => (
                  <View key={image.uri} style={styles.composerThumbWrap}>
                    <Image source={{ uri: image.uri }} style={styles.composerThumb} />
                    <Pressable
                      onPress={() => setDraftNewImages((cur) => cur.filter((_, i) => i !== index))}
                      style={styles.composerRemovePhoto}
                      accessibilityLabel="Remove photo"
                    >
                      <MaterialIcons name="close" size={14} color="#fff" />
                    </Pressable>
                  </View>
                ))}
                {totalImages < 4 ? (
                  <Pressable
                    onPress={() => void pickImages()}
                    style={[styles.composerAddPhoto, { borderColor: theme.border, backgroundColor: theme.background }]}
                  >
                    <MaterialIcons name="add" size={22} color={theme.muted} />
                    <Text style={{ color: theme.muted, fontSize: 12, fontWeight: "500" }}>Add photo</Text>
                  </Pressable>
                ) : null}
              </View>

              {composerFeedback ? (
                <Text style={[styles.composerError, { color: theme.error }]}>{composerFeedback}</Text>
              ) : null}
            </View>

            {/* Right column: Community timeline */}
            <View style={styles.feedColumn}>
              <View style={styles.desktopFeedHeader}>
                <View>
                  <Text style={[styles.desktopFeedTitle, { color: theme.foreground }]}>Community</Text>
                  <Text style={[styles.desktopFeedSubtitle, { color: theme.muted }]}>Share with your community</Text>
                </View>
                <View style={styles.filterPills}>
                  <Pressable
                    onPress={() => setPostFilter("all")}
                    style={[
                      styles.filterPill,
                      {
                        backgroundColor: postFilter === "all" ? theme.primary : theme.card,
                        borderColor: postFilter === "all" ? theme.primary : theme.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: postFilter === "all" ? "#FFFFFF" : theme.foreground,
                        fontSize: 13,
                        fontWeight: "600",
                      }}
                    >
                      All posts
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setPostFilter("mine")}
                    style={[
                      styles.filterPill,
                      {
                        backgroundColor: postFilter === "mine" ? theme.primary : theme.card,
                        borderColor: postFilter === "mine" ? theme.primary : theme.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: postFilter === "mine" ? "#FFFFFF" : theme.foreground,
                        fontSize: 13,
                        fontWeight: "600",
                      }}
                    >
                      My posts
                    </Text>
                  </Pressable>
                </View>
              </View>

              {banner ? (
                <View
                  style={[
                    styles.bannerBox,
                    {
                      backgroundColor: banner.kind === "error" ? "#FDECEC" : theme.soft,
                      borderColor: banner.kind === "error" ? "#FCA5A5" : theme.border,
                    },
                  ]}
                >
                  <Text style={{ color: banner.kind === "error" ? "#B42318" : theme.primary, flex: 1, fontSize: 13 }}>
                    {banner.text}
                  </Text>
                  <Pressable onPress={() => setBanner(null)}>
                    <MaterialIcons name="close" size={16} color={theme.muted} />
                  </Pressable>
                </View>
              ) : null}

              {error ? (
                <View style={styles.errorRow}>
                  <Text style={{ color: "#B42318", flex: 1 }}>{error}</Text>
                  <Pressable onPress={() => void load()}>
                    <Text style={{ color: theme.primary, fontWeight: "600" }}>Retry</Text>
                  </Pressable>
                </View>
              ) : null}

              {loading && posts.length === 0 ? (
                <ActivityIndicator color={theme.primary} style={{ marginTop: 48 }} />
              ) : filteredPosts.length === 0 ? (
                <View style={[styles.empty, { borderColor: theme.border, backgroundColor: theme.card }]}>
                  <MaterialIcons name="groups" size={34} color={theme.muted} />
                  <Text style={[styles.emptyText, { color: theme.muted }]}>
                    {error
                      ? "The community feed could not load."
                      : postFilter === "mine"
                        ? "You haven’t posted in the loaded feed yet."
                        : "No posts yet. Start the conversation."}
                  </Text>
                </View>
              ) : (
                <>
                  {filteredPosts.map((item) => (
                    <View key={item.id}>{renderPost({ item })}</View>
                  ))}
                  {cursor ? (
                    <Pressable onPress={() => void loadMore()} disabled={loadingMore} style={styles.more}>
                      {loadingMore ? (
                        <ActivityIndicator size="small" color={theme.primary} />
                      ) : (
                        <Text style={{ color: theme.primary, fontWeight: "600" }}>Load more</Text>
                      )}
                    </Pressable>
                  ) : null}
                </>
              )}
            </View>
          </View>
        </ScrollView>
        {modals}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={["top"]} style={[styles.safe, { backgroundColor: theme.background }]}>
      <FlatList
        data={posts}
        keyExtractor={(post) => String(post.id)}
        renderItem={renderPost}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={theme.primary} />}
        ListHeaderComponent={
          <>
            <TabPageHeader title="Community" subtitle="Share with your community" horizontalPadding={0} bottomSpacing={12} />
            <Pressable
              onPress={() => router.push("/(app)/(drawer)/(tabs)/feed/new")}
              style={[styles.sharePrompt, { backgroundColor: theme.card, borderColor: theme.border }]}
            >
              <View style={[styles.avatar, { backgroundColor: `${theme.primary}18` }]}>
                <Text style={{ color: theme.primary, fontWeight: "700" }}>{userInitial}</Text>
              </View>
              <Text style={{ color: theme.muted, flex: 1, fontSize: 15 }}>Share your gym experience</Text>
              <MaterialIcons name="image" size={24} color={theme.primary} />
            </Pressable>
            {banner ? (
              <View
                style={[
                  styles.bannerBox,
                  {
                    backgroundColor: banner.kind === "error" ? "#FDECEC" : theme.soft,
                    borderColor: banner.kind === "error" ? "#FCA5A5" : theme.border,
                  },
                ]}
              >
                <Text style={{ color: banner.kind === "error" ? "#B42318" : theme.primary, flex: 1, fontSize: 13 }}>
                  {banner.text}
                </Text>
                <Pressable onPress={() => setBanner(null)}>
                  <MaterialIcons name="close" size={16} color={theme.muted} />
                </Pressable>
              </View>
            ) : null}
            {error ? (
              <View style={styles.errorRow}>
                <Text style={{ color: "#B42318", flex: 1 }}>{error}</Text>
                <Pressable onPress={() => void load()}>
                  <Text style={{ color: theme.primary, fontWeight: "600" }}>Retry</Text>
                </Pressable>
              </View>
            ) : null}
          </>
        }
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator color={theme.primary} style={{ marginTop: 36 }} />
          ) : (
            <View style={[styles.empty, { borderColor: theme.border }]}>
              <MaterialIcons name="groups" size={34} color={theme.muted} />
              <Text style={[styles.emptyText, { color: theme.muted }]}>
                {error ? "The community feed could not load." : "No posts yet. Start the conversation."}
              </Text>
            </View>
          )
        }
        ListFooterComponent={
          cursor ? (
            <Pressable onPress={() => void loadMore()} style={styles.more}>
              <Text style={{ color: theme.primary, fontWeight: "600" }}>Load more</Text>
            </Pressable>
          ) : null
        }
      />
      {modals}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  list: { paddingHorizontal: 16, paddingBottom: 110 },
  sharePrompt: {
    minHeight: 72,
    borderWidth: 1,
    borderRadius: 18,
    padding: 14,
    marginBottom: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  // Desktop two-column layout
  desktopScroll: {
    width: "100%",
    maxWidth: 1960,
    alignSelf: "center",
    paddingHorizontal: 32,
    paddingTop: 28,
    paddingBottom: 64,
  },
  desktopColumns: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 32,
  },
  composerCard: {
    width: 360,
    borderWidth: 1,
    borderRadius: 18,
    padding: 20,
    ...(Platform.OS === "web" ? ({ position: "sticky", top: 92 } as any) : {}),
  },
  composerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  composerTitle: { fontSize: 18, fontWeight: "700" },
  composerHeaderActions: { flexDirection: "row", alignItems: "center", gap: 10 },
  cancelEditBtn: { paddingHorizontal: 8, paddingVertical: 6 },
  composerSubmitBtn: {
    minWidth: 68,
    height: 34,
    borderRadius: 17,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  composerSubmitText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  composerIdentity: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14 },
  composerInput: {
    minHeight: 150,
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 14,
    fontSize: 14,
    lineHeight: 20,
  },
  composerCounter: { textAlign: "right", fontSize: 12, marginTop: 6 },
  composerPhotosLabel: {
    marginTop: 14,
    marginBottom: 10,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.7,
  },
  composerPhotoRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  composerThumbWrap: { width: 88, height: 88, position: "relative" },
  composerThumb: { width: "100%", height: "100%", borderRadius: 12, backgroundColor: "#dce3ef" },
  composerRemovePhoto: {
    position: "absolute",
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#101828",
    alignItems: "center",
    justifyContent: "center",
  },
  composerAddPhoto: {
    width: 88,
    height: 88,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  composerError: { marginTop: 12, fontSize: 13 },
  feedColumn: { flex: 1, minWidth: 0 },
  desktopFeedHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    marginBottom: 16,
  },
  desktopFeedTitle: { fontSize: 28, fontWeight: "800", letterSpacing: -0.4 },
  desktopFeedSubtitle: { fontSize: 14, marginTop: 2 },
  filterPills: { flexDirection: "row", alignItems: "center", gap: 8 },
  filterPill: {
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  // Post card
  post: { borderWidth: 1, borderRadius: 16, padding: 14, marginBottom: 12 },
  desktopPost: { padding: 18, marginBottom: 14 },
  postHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  ownerActions: { flexDirection: "row", alignItems: "center", gap: 14 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarImage: { width: "100%", height: "100%" },
  name: { fontSize: 14, fontWeight: "700" },
  date: { fontSize: 12, marginTop: 2 },
  postText: { fontSize: 15, lineHeight: 22, marginTop: 12 },
  postImage: { width: "100%", aspectRatio: 1.25, borderRadius: 12, marginTop: 10, backgroundColor: "#e4e7ec" },
  desktopPostImage: { width: "100%", maxHeight: 360, aspectRatio: 1.7, borderRadius: 12, marginTop: 12 },
  desktopImageGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 12 },
  desktopPostImageHalf: {
    width: Platform.OS === "web" ? ("calc((100% - 10px) / 2)" as any) : "48%",
    aspectRatio: 1.35,
    borderRadius: 12,
    marginTop: 0,
  },
  actions: {
    flexDirection: "row",
    gap: 24,
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 12,
    paddingTop: 10,
  },
  action: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 32 },
  actionText: { fontSize: 13 },
  comments: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8, marginTop: 8 },
  comment: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 7 },
  commentName: { fontSize: 12, fontWeight: "700" },
  commentInputRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 },
  commentInput: { flex: 1, minHeight: 42, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12 },
  send: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  empty: {
    alignItems: "center",
    borderWidth: 1,
    borderStyle: "dashed",
    borderRadius: 16,
    padding: 28,
    gap: 8,
    marginTop: 4,
  },
  emptyText: { textAlign: "center", fontSize: 13 },
  errorRow: { flexDirection: "row", alignItems: "center", paddingVertical: 8 },
  bannerBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 12,
  },
  more: { alignItems: "center", paddingVertical: 16 },
  // Web modals
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: {
    width: "100%",
    maxWidth: 400,
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
  },
  modalTitle: { fontSize: 18, fontWeight: "700" },
  modalBody: { fontSize: 14, lineHeight: 20, marginTop: 6 },
  modalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 20,
  },
  modalBtn: {
    minWidth: 88,
    height: 38,
    borderRadius: 10,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  reportOptions: { gap: 8, marginTop: 16 },
  reportOptionBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  modalCancelWide: {
    marginTop: 14,
    height: 38,
    borderWidth: 1,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
});
