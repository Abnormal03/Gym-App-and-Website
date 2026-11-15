import { useTheme } from "../../hooks/useTheme";
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Image,
  Pressable,
} from "react-native";
import { useState } from "react";
import { User } from "../../types/user.types";
import { Button } from "../common/Button";
import * as ImagePicker from "expo-image-picker";
import { useUpload } from "../../hooks/useUpload";

export interface props {
  user: User | null;
  profileLoading: boolean;
  onClose: () => void;
  onUploaded: () => Promise<void>;
}

const ProfilePicture = ({
  onClose,
  onUploaded,
  user,
  profileLoading,
}: props) => {
  const { mode, theme } = useTheme();
  const { error, success, uploading, uploadImage } = useUpload();
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const photoUri = previewUri ?? user?.photoUrl;

  const pickImage = async () => {
    // const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

    // if (!permission.granted) {
    //   Alert.alert("Permission needed", "Permission to Gallary is Required.");
    //   return;
    // }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];

      const fileUri = asset.uri;
      setPreviewUri(fileUri);
      const name = asset.fileName || fileUri.split("/").pop() || "upload.jpg";
      const filetype = asset.mimeType || "image/jpeg";

      const uploaded = await uploadImage({
        name,
        type: filetype,
        uri: fileUri,
      });
      if (uploaded) {
        await onUploaded();
        setPreviewUri(null);
      } else {
        setPreviewUri(null);
      }
    }
  };

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close photo dialog" onPress={onClose} style={StyleSheet.absoluteFill} />
        <View style={[styles.dialog, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <TouchableOpacity onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" style={styles.modalClose}>
            <Text style={{ fontSize: 22, color: theme.muted }}>×</Text>
          </TouchableOpacity>
          <View style={styles.avatarSection}>
            <View style={{ marginBottom: 16 }}>
              {photoUri ? (
                <Image source={{ uri: photoUri }} style={styles.previewAvatar} />
              ) : (
                <View style={[styles.avatarPlaceholder, { backgroundColor: `${theme.primary}18` }]}>
                  <Text style={[styles.avatarInitial, { color: theme.primary }]}>
                    {user?.name?.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "U"}
                  </Text>
                </View>
              )}
            </View>
            <Text style={[styles.avatarName, { color: theme.foreground }]}>
              {user?.name}
            </Text>
            <Text style={[styles.avatarEmail, { color: theme.muted }]}>
              {user?.email}
            </Text>
          </View>

          {success && <Text style={[styles.successText, { color: theme.success }]}>{success}</Text>}
          {error && <Text style={[styles.errorText, { color: theme.error, textAlign: "center", marginBottom: 8 }]}>{error}</Text>}
          <Text style={[styles.dialogHint, { color: theme.muted }]}>Choose a clear photo to personalize your profile.</Text>
          <Button
            title="Choose photo"
            mode={mode}
            onPress={pickImage}
            loading={uploading || profileLoading}
            disabled={uploading || profileLoading}
            variant="primary"
            style={styles.chooseButton}
          />
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(15, 23, 42, 0.48)", justifyContent: "center", alignItems: "center", padding: 24 },
  dialog: { width: "100%", maxWidth: 360, borderRadius: 22, borderWidth: 1, paddingHorizontal: 22, paddingTop: 24, paddingBottom: 22, position: "relative" },
  modalClose: {
    position: "absolute",
    top: 10,
    right: 12,
    zIndex: 1,
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarSection: { alignItems: "center", paddingTop: 12 },
  previewAvatar: { width: 144, height: 144, borderRadius: 72 },
  avatarName: { fontSize: 20, fontWeight: "700", marginBottom: 4 },
  avatarEmail: { fontSize: 14 },
  avatarPlaceholder: {
    width: 144,
    height: 144,
    borderRadius: 72,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#33333322",
  },
  avatarInitial: { fontSize: 42, fontWeight: "700" },
  successText: { fontSize: 13, fontWeight: "600", textAlign: "center", marginBottom: 10 },
  errorText: { fontSize: 13, fontWeight: "600" },
  dialogHint: { fontSize: 13, textAlign: "center", lineHeight: 19, marginTop: 12, marginBottom: 18 },
  chooseButton: { width: "100%", alignSelf: "center", borderRadius: 13 },
});

export default ProfilePicture;
