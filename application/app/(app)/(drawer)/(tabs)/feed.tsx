import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Image, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../../../../src/hooks/useTheme";
import { TabPageHeader } from "../../../../src/components/common/TabPageHeader";
import { communityService } from "../../../../src/services/community.service";
import { imageUploadServices } from "../../../../src/services/imageUpload.service";
import { CommunityComment, CommunityPost } from "../../../../src/types/community.types";
import { useAuthStore } from "../../../../src/store/auth.store";
import { useFocusEffect, useRouter } from "expo-router";

const errorMessage = (error: unknown) => typeof error === "string" ? error : "Something went wrong. Please try again.";

export default function FeedScreen() {
  const { theme } = useTheme();
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [expandedPost, setExpandedPost] = useState<number | null>(null);
  const [comments, setComments] = useState<CommunityComment[]>([]);
  const [commentDraft, setCommentDraft] = useState("");
  const [commentBusy, setCommentBusy] = useState(false);

  const load = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true); else setLoading(true);
    setError("");
    try {
      const page = await communityService.posts(refresh ? undefined : undefined);
      setPosts(page.posts); setCursor(page.nextCursor);
    } catch (e) { setError(errorMessage(e)); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useFocusEffect(useCallback(() => {
    void load();
  }, [load]));

  const editPost = (post: CommunityPost) => router.push({ pathname: "/(app)/(drawer)/(tabs)/feed/new", params: { editPostId: String(post.id), text: post.text, imageUrls: JSON.stringify(post.images.map((image) => image.url)) } });
  const toggleLike = async (post: CommunityPost) => {
    try {
      const result = await communityService.like(post.id);
      setPosts((current) => current.map((item) => item.id === post.id ? { ...item, likedByMe: result.liked, likeCount: result.likeCount } : item));
    } catch (e) { Alert.alert("Could not update like", errorMessage(e)); }
  };
  const toggleComments = async (postId: number) => {
    if (expandedPost === postId) { setExpandedPost(null); return; }
    setExpandedPost(postId); setComments([]);
    try { const page = await communityService.comments(postId); setComments(page.comments); }
    catch (e) { Alert.alert("Could not load comments", errorMessage(e)); }
  };
  const sendComment = async (postId: number) => {
    if (!commentDraft.trim()) return;
    setCommentBusy(true);
    try {
      const { comment } = await communityService.createComment(postId, commentDraft);
      setComments((current) => [...current, comment]);
      setPosts((current) => current.map((post) => post.id === postId ? { ...post, commentCount: post.commentCount + 1 } : post));
      setCommentDraft("");
    } catch (e) { Alert.alert("Could not add comment", errorMessage(e)); }
    finally { setCommentBusy(false); }
  };
  const reportPost = (post: CommunityPost) => Alert.alert("Report post", "Choose a reason for reporting this post.", [
    { text: "Spam", onPress: () => void communityService.reportPost(post.id, "SPAM").then(() => Alert.alert("Reported", "The admin team will review this post.")).catch((e) => Alert.alert("Could not report", errorMessage(e))) },
    { text: "Inappropriate", onPress: () => void communityService.reportPost(post.id, "INAPPROPRIATE").then(() => Alert.alert("Reported", "The admin team will review this post.")).catch((e) => Alert.alert("Could not report", errorMessage(e))) },
    { text: "Other", onPress: () => void communityService.reportPost(post.id, "OTHER").then(() => Alert.alert("Reported", "The admin team will review this post.")).catch((e) => Alert.alert("Could not report", errorMessage(e))) },
    { text: "Cancel", style: "cancel" },
  ]);
  const removePost = (post: CommunityPost) => Alert.alert("Delete post?", "This removes your post from the community.", [
    { text: "Cancel", style: "cancel" },
    { text: "Delete", style: "destructive", onPress: () => void communityService.deletePost(post.id).then(() => setPosts((current) => current.filter((item) => item.id !== post.id))).catch((e) => Alert.alert("Could not delete", errorMessage(e))) },
  ]);
  const removeComment = (comment: CommunityComment) => Alert.alert("Delete comment?", "This removes your comment.", [
    { text: "Cancel", style: "cancel" },
    { text: "Delete", style: "destructive", onPress: () => void communityService.deleteComment(comment.id).then(() => { setComments((current) => current.filter((item) => item.id !== comment.id)); setPosts((current) => current.map((post) => post.id === expandedPost ? { ...post, commentCount: Math.max(0, post.commentCount - 1) } : post)); Alert.alert("Comment deleted", "Your comment was removed."); }).catch((e) => Alert.alert("Could not delete", errorMessage(e))) },
  ]);
  const reportComment = (comment: CommunityComment) => Alert.alert("Report comment", "Report this comment for admin review?", [
    { text: "Report", style: "destructive", onPress: () => void communityService.reportComment(comment.id, "OTHER").then(() => Alert.alert("Reported", "The admin team will review this comment.")).catch((e) => Alert.alert("Could not report", errorMessage(e))) },
    { text: "Cancel", style: "cancel" },
  ]);

  const renderPost = ({ item }: { item: CommunityPost }) => (
    <View style={[styles.post, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={styles.postHeader}>
        <View style={[styles.avatar, { backgroundColor: `${theme.primary}18` }]}><Text style={{ color: theme.primary, fontWeight: "700" }}>{item.author.name.slice(0, 1).toUpperCase()}</Text></View>
        <View style={{ flex: 1 }}><Text style={[styles.name, { color: theme.foreground }]}>{item.author.name}</Text><Text style={[styles.date, { color: theme.muted }]}>{new Date(item.createdAt).toLocaleString()}</Text></View>
        {item.author.id === user?.id ? <View style={styles.ownerActions}><Pressable onPress={() => editPost(item)} accessibilityLabel="Edit your post"><MaterialIcons name="edit" size={19} color={theme.muted} /></Pressable><Pressable onPress={() => removePost(item)} accessibilityLabel="Delete your post"><MaterialIcons name="delete-outline" size={21} color={theme.muted} /></Pressable></View> : <Pressable onPress={() => reportPost(item)} accessibilityLabel="Report post"><MaterialIcons name="flag" size={20} color={theme.muted} /></Pressable>}
      </View>
      <Text style={[styles.postText, { color: theme.foreground }]}>{item.text}</Text>
      {item.images.map((image) => <Image key={image.url} source={{ uri: image.url }} style={styles.postImage} resizeMode="cover" />)}
      <View style={[styles.actions, { borderTopColor: theme.border }]}>
        <Pressable onPress={() => void toggleLike(item)} style={styles.action} accessibilityRole="button" accessibilityLabel={item.likedByMe ? "Unlike post" : "Like post"}>
          <MaterialIcons name={item.likedByMe ? "favorite" : "favorite-border"} size={20} color={item.likedByMe ? theme.primary : theme.muted} /><Text style={[styles.actionText, { color: theme.muted }]}>{item.likeCount}</Text>
        </Pressable>
        <Pressable onPress={() => void toggleComments(item.id)} style={styles.action} accessibilityRole="button" accessibilityLabel="Show comments">
          <MaterialIcons name="chat-bubble-outline" size={20} color={theme.muted} /><Text style={[styles.actionText, { color: theme.muted }]}>{item.commentCount} comments</Text>
        </Pressable>
      </View>
      {expandedPost === item.id && <View style={styles.comments}>
        {comments.map((comment) => { const ownComment = comment.isMine || comment.author.id === user?.id; return <View key={comment.id} style={styles.comment}><Text style={[styles.commentName, { color: theme.foreground }]}>{comment.author.name}</Text><Text style={{ color: theme.foreground, flex: 1 }}>{comment.text}</Text><Pressable onPress={() => ownComment ? removeComment(comment) : reportComment(comment)} accessibilityRole="button" accessibilityLabel={ownComment ? "Delete comment" : "Report comment"}><MaterialIcons name={ownComment ? "delete-outline" : "flag"} size={17} color={theme.muted} /></Pressable></View>; })}
        {!comments.length && <Text style={{ color: theme.muted, paddingVertical: 8 }}>No comments yet.</Text>}
        <View style={styles.commentInputRow}><TextInput value={commentDraft} onChangeText={setCommentDraft} placeholder="Write a comment" placeholderTextColor={theme.muted} style={[styles.commentInput, { color: theme.foreground, borderColor: theme.border }]} maxLength={1000} /><Pressable disabled={commentBusy || !commentDraft.trim()} onPress={() => void sendComment(item.id)} style={[styles.send, { backgroundColor: theme.primary }]}><MaterialIcons name="send" size={18} color="#fff" /></Pressable></View>
      </View>}
    </View>
  );

  return <SafeAreaView edges={["top"]} style={[styles.safe, { backgroundColor: theme.background }]}>
    <FlatList data={posts} keyExtractor={(post) => String(post.id)} renderItem={renderPost} contentContainerStyle={styles.list} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={theme.primary} />} ListHeaderComponent={<><TabPageHeader title="Community" subtitle="Share with your community" horizontalPadding={0} bottomSpacing={12} /><Pressable onPress={() => router.push("/(app)/(drawer)/(tabs)/feed/new")} style={[styles.sharePrompt, { backgroundColor: theme.card, borderColor: theme.border }]}><View style={[styles.avatar, { backgroundColor: `${theme.primary}18` }]}><Text style={{ color: theme.primary, fontWeight: "700" }}>{user?.name?.slice(0, 1).toUpperCase() || "M"}</Text></View><Text style={{ color: theme.muted, flex: 1, fontSize: 15 }}>Share your gym experience</Text><MaterialIcons name="image" size={24} color={theme.primary} /></Pressable>{error ? <View style={styles.errorRow}><Text style={{ color: "#B42318", flex: 1 }}>{error}</Text><Pressable onPress={() => void load()}><Text style={{ color: theme.primary, fontWeight: "600" }}>Retry</Text></Pressable></View> : null}</>} ListEmptyComponent={loading ? <ActivityIndicator color={theme.primary} style={{ marginTop: 36 }} /> : <View style={[styles.empty, { borderColor: theme.border }]}><MaterialIcons name="groups" size={34} color={theme.muted} /><Text style={[styles.emptyText, { color: theme.muted }]}>{error ? "The community feed could not load." : "No posts yet. Start the conversation."}</Text></View>} ListFooterComponent={cursor ? <Pressable onPress={() => void communityService.posts(cursor).then((page) => { setPosts((current) => [...current, ...page.posts]); setCursor(page.nextCursor); }).catch((e) => Alert.alert("Could not load more", errorMessage(e)))} style={styles.more}><Text style={{ color: theme.primary, fontWeight: "600" }}>Load more</Text></Pressable> : null} />
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1 }, list: { paddingHorizontal: 16, paddingBottom: 110 }, sharePrompt: { minHeight: 72, borderWidth: 1, borderRadius: 18, padding: 14, marginBottom: 14, flexDirection: "row", alignItems: "center", gap: 12 }, post: { borderWidth: 1, borderRadius: 16, padding: 14, marginBottom: 12 }, postHeader: { flexDirection: "row", alignItems: "center", gap: 10 }, ownerActions: { flexDirection: "row", alignItems: "center", gap: 14 }, avatar: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" }, name: { fontSize: 14, fontWeight: "700" }, date: { fontSize: 11, marginTop: 2 }, postText: { fontSize: 15, lineHeight: 22, marginTop: 12 }, postImage: { width: "100%", aspectRatio: 1.25, borderRadius: 12, marginTop: 10, backgroundColor: "#e4e7ec" }, actions: { flexDirection: "row", gap: 24, borderTopWidth: StyleSheet.hairlineWidth, marginTop: 12, paddingTop: 10 }, action: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 32 }, actionText: { fontSize: 13 }, comments: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "#e2e7f0", paddingTop: 8, marginTop: 8 }, comment: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 7 }, commentName: { fontSize: 12, fontWeight: "700" }, commentInputRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 }, commentInput: { flex: 1, minHeight: 42, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12 }, send: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" }, empty: { alignItems: "center", borderWidth: 1, borderStyle: "dashed", borderRadius: 16, padding: 28, gap: 8, marginTop: 4 }, emptyText: { textAlign: "center", fontSize: 13 }, errorRow: { flexDirection: "row", alignItems: "center", paddingVertical: 8 }, more: { alignItems: "center", paddingVertical: 16 },
});
