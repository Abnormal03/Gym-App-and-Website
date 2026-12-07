import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useTheme } from "../../../../../src/hooks/useTheme";
import { useAuthStore } from "../../../../../src/store/auth.store";
import { communityService } from "../../../../../src/services/community.service";
import { imageUploadServices } from "../../../../../src/services/imageUpload.service";
import { SafeAreaView } from "react-native-safe-area-context";

const messageOf = (error: unknown) => {
  if (typeof error === "string") return error;
  if (error instanceof Error && error.message) return error.message;
  if (error && typeof error === "object" && "response" in error) {
    const response = (error as { response?: { data?: { message?: string; error?: string } } }).response;
    if (response?.data?.message) return response.data.message;
    if (response?.data?.error) return response.data.error;
  }
  return "Something went wrong. Please try again.";
};

export default function NewCommunityPostScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ editPostId?: string; text?: string; imageUrls?: string }>();
  const { theme } = useTheme();
  const user = useAuthStore((state) => state.user);
  const editId = Number(params.editPostId) || null;
  const [text, setText] = useState(params.text || "");
  const [imageUrls, setImageUrls] = useState<string[]>(() => {
    try { return params.imageUrls ? JSON.parse(params.imageUrls) : []; } catch { return []; }
  });
  const [newImages, setNewImages] = useState<ImagePicker.ImagePickerAsset[]>([]);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    setText(params.text || "");
    try { setImageUrls(params.imageUrls ? JSON.parse(params.imageUrls) : []); } catch { setImageUrls([]); }
  }, [params.editPostId, params.text, params.imageUrls]);

  const pickImages = async () => {
    const remaining = Math.max(0, 4 - imageUrls.length - newImages.length);
    if (!remaining) { setFeedback("You can add up to four photos."); return; }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsMultipleSelection: true, selectionLimit: remaining, quality: 0.82, preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible });
    if (!result.canceled) setNewImages((current) => [...current, ...result.assets].slice(0, remaining));
  };
  const publish = async () => {
    if (!text.trim()) { setFeedback("Write something before publishing your post."); return; }
    setSaving(true); setFeedback("");
    try {
      const uploaded = await Promise.all(newImages.map((image, index) => imageUploadServices.uploadImage({ uri: image.uri, name: image.fileName || `community-${Date.now()}-${index}.jpg`, type: image.mimeType || "image/jpeg", file: image.file })));
      if (editId) await communityService.updatePost(editId, text, [...imageUrls, ...uploaded]);
      else await communityService.createPost(text, [...imageUrls, ...uploaded]);
      router.replace("/(app)/(drawer)/(tabs)/feed");
    } catch (error) { setFeedback(`Your post could not be ${editId ? "updated" : "shared"}. ${messageOf(error)}`); }
    finally { setSaving(false); }
  };

  return <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
    <Stack.Screen options={{ headerShown: false }} />
    <View style={styles.header}>
      <Pressable onPress={() => router.back()} style={[styles.close, { backgroundColor: theme.card, borderColor: theme.border }]} accessibilityLabel="Close composer"><MaterialIcons name="close" size={24} color={theme.foreground} /></Pressable>
      <Text style={[styles.title, { color: theme.foreground }]}>{editId ? "Edit post" : "New post"}</Text>
      <Pressable disabled={saving} onPress={() => void publish()} style={[styles.topPost, { backgroundColor: theme.primary, opacity: saving ? 0.6 : 1 }]}>{saving ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.topPostText}>{editId ? "Save" : "Post"}</Text>}</Pressable>
    </View>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.identity}>
        <View style={[styles.avatar, { backgroundColor: `${theme.primary}18` }]}><Text style={{ color: theme.primary, fontSize: 17, fontWeight: "700" }}>{user?.name?.slice(0, 1).toUpperCase() || "M"}</Text></View>
        <View><Text style={[styles.name, { color: theme.foreground }]}>{user?.name || "Member"}</Text><Text style={[styles.communityLabel, { color: theme.primary }]}>Community post</Text></View>
      </View>
      <TextInput multiline value={text} onChangeText={(value) => { setText(value); setFeedback(""); }} placeholder="How was your session?" placeholderTextColor={theme.muted} maxLength={2000} textAlignVertical="top" style={[styles.input, { backgroundColor: theme.card, borderColor: theme.primary, color: theme.foreground }]} />
      <Text style={[styles.counter, { color: theme.muted }]}>{text.length} / 2000</Text>
      <Text style={[styles.section, { color: theme.muted }]}>PHOTOS</Text>
      <View style={styles.photos}>
        {imageUrls.map((url) => <View key={url} style={styles.photoWrap}><Image source={{ uri: url }} style={styles.photo} /><Pressable onPress={() => setImageUrls((current) => current.filter((item) => item !== url))} style={styles.removePhoto}><MaterialIcons name="close" size={16} color="#fff" /></Pressable></View>)}
        {newImages.map((image, index) => <View key={image.uri} style={styles.photoWrap}><Image source={{ uri: image.uri }} style={styles.photo} /><Pressable onPress={() => setNewImages((current) => current.filter((_, i) => i !== index))} style={styles.removePhoto}><MaterialIcons name="close" size={16} color="#fff" /></Pressable></View>)}
        {imageUrls.length + newImages.length < 4 && <Pressable onPress={() => void pickImages()} style={[styles.addPhoto, { backgroundColor: theme.input, borderColor: theme.border }]}><MaterialIcons name="add" size={30} color={theme.muted} /><Text style={{ color: theme.muted }}>Add photo</Text></Pressable>}
      </View>
      {feedback ? <Text accessibilityLiveRegion="polite" style={styles.feedback}>{feedback}</Text> : null}
    </ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({ safe: { flex: 1 }, header: { minHeight: 76, flexDirection: "row", alignItems: "center", paddingHorizontal: 20, gap: 14 }, close: { height: 44, width: 44, borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center" }, title: { flex: 1, fontSize: 20, fontWeight: "700" }, topPost: { minWidth: 76, height: 44, borderRadius: 24, alignItems: "center", justifyContent: "center", paddingHorizontal: 18 }, topPostText: { color: "#fff", fontSize: 15, fontWeight: "700" }, content: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 28 }, identity: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 24 }, avatar: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" }, name: { fontSize: 16, fontWeight: "700" }, communityLabel: { fontSize: 13, marginTop: 4 }, input: { minHeight: 240, borderWidth: 1.5, borderRadius: 20, padding: 16, fontSize: 16, lineHeight: 24 }, counter: { textAlign: "right", fontSize: 13, marginTop: 8 }, section: { marginTop: 28, marginBottom: 12, fontSize: 13, fontWeight: "700", letterSpacing: 0.6 }, photos: { flexDirection: "row", flexWrap: "wrap", gap: 12 }, photoWrap: { width: 100, height: 120, position: "relative" }, photo: { width: "100%", height: "100%", borderRadius: 14, backgroundColor: "#dce3ef" }, removePhoto: { position: "absolute", top: -6, right: -6, width: 28, height: 28, borderRadius: 14, backgroundColor: "#101828", alignItems: "center", justifyContent: "center" }, addPhoto: { width: 100, height: 120, borderWidth: 1.5, borderStyle: "dashed", borderRadius: 14, alignItems: "center", justifyContent: "center", gap: 4 }, feedback: { marginTop: 16, color: "#b42318", fontSize: 13 } });
