import { MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import ProfilePicture from "../../../../src/components/profile/ProfilePicture";
import { confirmAction } from "../../../../src/utils/confirmAction";
import { useProfile } from "../../../../src/hooks/useProfile";
import { useTheme } from "../../../../src/hooks/useTheme";
import { useAuthStore } from "../../../../src/store/auth.store";
import { TabPageHeader } from "../../../../src/components/common/TabPageHeader";

export default function ProfileScreen() {
  const { theme } = useTheme();
  const router = useRouter();
  const { logout } = useAuthStore();
  const {
    user: savedUser,
    saving,
    error,
    success,
    savingPass,
    passError,
    updateChange,
    loading,
    updateProfile,
    changePassword,
    loadProfile,
  } = useProfile();

  const [user, setUser] = useState(savedUser);
  const [name, setName] = useState(savedUser?.name ?? "");
  const [phone, setPhone] = useState(savedUser?.phone ?? "");
  const [editing, setEditing] = useState(false);
  const [openPhoto, setOpenPhoto] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [focusedField, setFocusedField] = useState<string | null>("name");
  const loadRequestId = useRef(0);

  const loadUser = async () => {
    const requestId = ++loadRequestId.current;
    const loadedUser = await loadProfile();
    if (requestId !== loadRequestId.current) return;
    setUser(loadedUser);
    setName(loadedUser?.name ?? "");
    setPhone(loadedUser?.phone ?? "");
  };

  useEffect(() => {
    void loadUser();
  }, [updateChange]);

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert("Validation", "Name cannot be empty");
      return;
    }
    const updated = await updateProfile({ name: name.trim(), phone: phone.trim() });
    if (updated) {
      setUser((current) => current ? { ...current, name: name.trim(), phone: phone.trim() } : current);
      setEditing(false);
      setFocusedField(null);
    }
  };

  const cancelEdit = () => {
    setName(user?.name ?? "");
    setPhone(user?.phone ?? "");
    setOpenPhoto(false);
    setEditing(false);
    setFocusedField(null);
  };

  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      Alert.alert("Validation", "All password fields are required");
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert("Validation", "New passwords do not match");
      return;
    }
    if (newPassword.length < 8) {
      Alert.alert("Validation", "Password must be at least 8 characters");
      return;
    }
    await changePassword({ currentPassword, newPassword });
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setShowPassword(false);
  };

  const handleLogout = () => {
    confirmAction("Log Out", "Are you sure you want to log out?", "Log Out", async () => {
      await logout();
      router.replace("/(auth)/login");
    });
  };

  const memberSince = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString("en-US", { month: "short", year: "numeric" })
    : "—";

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]} edges={["top"]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={styles.page}>
          <TabPageHeader
            title={editing ? "Edit profile" : "Profile"}
            rightElement={editing ? (
              <Pressable onPress={cancelEdit} accessibilityRole="button" style={styles.editButton}>
                <Text style={[styles.editButtonText, { color: theme.primary }]}>Cancel</Text>
              </Pressable>
            ) : (
              <Pressable onPress={() => { setEditing(true); setFocusedField("name"); }} accessibilityRole="button" style={[styles.editButton, { backgroundColor: theme.card, borderColor: theme.primary }]}>
                <MaterialIcons name="edit" size={16} color={theme.primary} />
                <Text style={[styles.editButtonText, { color: theme.primary }]}>Edit</Text>
              </Pressable>
            )}
          />

          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {editing && openPhoto && <ProfilePicture user={user} onClose={() => setOpenPhoto(false)} onUploaded={loadUser} profileLoading={loading} />}

            <View style={styles.identity}>
              <Pressable onPress={() => editing && setOpenPhoto(true)} disabled={!editing} accessibilityRole="button" accessibilityLabel="Change profile photo" style={styles.avatarPressable}>
                {user?.photoUrl ? (
                  <Image source={{ uri: user.photoUrl }} style={styles.avatar} />
                ) : (
                  <View style={[styles.avatar, styles.avatarFallback, { backgroundColor: theme.input }]}>
                    <Text style={[styles.avatarInitials, { color: theme.primary }]}>{getInitials(user?.name)}</Text>
                  </View>
                )}
                {editing && <View style={[styles.cameraBadge, { backgroundColor: theme.primary, borderColor: theme.background }]}>
                  <MaterialIcons name="photo-camera" size={15} color="#FFFFFF" />
                </View>}
              </Pressable>
              {editing && (
                <Pressable onPress={() => setOpenPhoto(true)} accessibilityRole="button" style={styles.changePhotoButton}>
                  <MaterialIcons name="photo-camera" size={15} color={theme.primary} />
                  <Text style={[styles.changePhotoText, { color: theme.primary }]}>Change photo</Text>
                </Pressable>
              )}
              <Text style={[styles.identityName, { color: theme.foreground }]}>{user?.name ?? "Member"}</Text>
              <Text style={[styles.identityEmail, { color: theme.muted }]}>{user?.email ?? ""}</Text>
            </View>

            {(success || error) && <Text style={[styles.notice, { color: error ? theme.error : theme.success }]}>{error ?? success}</Text>}

            {!editing && (
              <View style={[styles.statsCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <View style={styles.stat}>
                  <Text style={[styles.statValue, { color: theme.foreground }]}>{user?.totalBookings ?? "—"}</Text>
                  <Text style={[styles.statLabel, { color: theme.muted }]}>Total bookings</Text>
                </View>
                <View style={[styles.statDivider, { backgroundColor: theme.border }]} />
                <View style={styles.stat}>
                  <Text style={[styles.statValue, { color: theme.foreground }]}>{memberSince}</Text>
                  <Text style={[styles.statLabel, { color: theme.muted }]}>Member since</Text>
                </View>
              </View>
            )}

            <Text style={[styles.sectionHeading, { color: theme.muted }]}>PERSONAL INFORMATION</Text>
            <View style={[styles.infoCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
              {editing ? (
                <>
                  <EditField icon="person-outline" label="Full name" value={name} onChangeText={setName} focused={focusedField === "name"} onFocus={() => setFocusedField("name")} theme={theme} />
                  <EditField icon="call" label="Phone" value={phone} onChangeText={setPhone} focused={focusedField === "phone"} onFocus={() => setFocusedField("phone")} theme={theme} keyboardType="phone-pad" />
                  <View style={styles.editFieldWrap}>
                    <View style={styles.fieldIcon}><MaterialIcons name="mail-outline" size={20} color={theme.muted} /></View>
                    <View style={styles.fieldCopy}>
                      <Text style={[styles.fieldLabel, { color: theme.muted }]}>Email</Text>
                      <View style={[styles.emailField, { backgroundColor: theme.input, borderColor: theme.border }]}>
                        <Text numberOfLines={1} style={[styles.emailValue, { color: theme.muted }]}>{user?.email ?? ""}</Text>
                        <MaterialIcons name="lock-outline" size={17} color={theme.muted} />
                      </View>
                      <Text style={[styles.helperText, { color: theme.muted }]}>Email can’t be changed.</Text>
                    </View>
                  </View>
                </>
              ) : (
                <>
                  <InfoRow icon="person-outline" label="Full name" value={user?.name ?? "—"} theme={theme} />
                  <InfoRow icon="call" label="Phone" value={user?.phone || "—"} theme={theme} />
                  <InfoRow icon="mail-outline" label="Email" value={user?.email ?? "—"} theme={theme} last />
                </>
              )}
            </View>

            {!editing && (
              <>
                <Text style={[styles.sectionHeading, { color: theme.muted }]}>ACCOUNT</Text>
                <View style={[styles.infoCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
                  <Pressable onPress={() => setShowPassword(!showPassword)} style={[styles.accountRow, { borderBottomColor: theme.border }]}>
                    <MaterialIcons name="lock-outline" size={20} color={theme.muted} />
                    <Text style={[styles.accountLabel, { color: theme.foreground }]}>Change password</Text>
                    <MaterialIcons name={showPassword ? "expand-less" : "chevron-right"} size={22} color={theme.muted} />
                  </Pressable>
                  {showPassword && (
                    <View style={styles.passwordForm}>
                      {[{ value: currentPassword, set: setCurrentPassword, placeholder: "Current password" }, { value: newPassword, set: setNewPassword, placeholder: "New password" }, { value: confirmPassword, set: setConfirmPassword, placeholder: "Confirm new password" }].map((field) => (
                        <TextInput key={field.placeholder} value={field.value} onChangeText={field.set} secureTextEntry placeholder={field.placeholder} placeholderTextColor={theme.muted} style={[styles.passwordInput, { color: theme.foreground, backgroundColor: theme.input, borderColor: theme.border }]} />
                      ))}
                      {passError && <Text style={{ color: theme.error }}>{passError}</Text>}
                      <Pressable onPress={() => void handleChangePassword()} disabled={savingPass} style={[styles.passwordButton, { backgroundColor: theme.primary }]}>
                        {savingPass ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.saveText}>Update password</Text>}
                      </Pressable>
                    </View>
                  )}
                  <Pressable onPress={() => router.push("/settings")} style={[styles.accountRow, { borderBottomColor: theme.border }]}>
                    <MaterialIcons name="notifications-none" size={20} color={theme.muted} />
                    <Text style={[styles.accountLabel, { color: theme.foreground }]}>Notification settings</Text>
                    <MaterialIcons name="chevron-right" size={22} color={theme.muted} />
                  </Pressable>
                </View>
                <Pressable onPress={handleLogout} style={[styles.logoutButton, { borderColor: theme.error }]}>
                  <MaterialIcons name="logout" size={18} color={theme.error} />
                  <Text style={[styles.logoutText, { color: theme.error }]}>Log out</Text>
                </Pressable>
              </>
            )}
          </ScrollView>

          {editing && (
            <View style={[styles.footer, { backgroundColor: theme.card, borderTopColor: theme.border }]}>
              <Pressable onPress={() => void handleSave()} disabled={saving} style={[styles.saveButton, { backgroundColor: theme.primary }]}>
                {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.saveText}>Save changes</Text>}
              </Pressable>
              <Pressable onPress={cancelEdit} style={styles.cancelButton}>
                <Text style={[styles.cancelText, { color: theme.muted }]}>Cancel</Text>
              </Pressable>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function getInitials(name?: string) {
  return name?.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "U";
}

function InfoRow({ icon, label, value, theme, last = false }: { icon: keyof typeof MaterialIcons.glyphMap; label: string; value: string; theme: ReturnType<typeof useTheme>["theme"]; last?: boolean }) {
  return (
    <View style={[styles.infoRow, !last && { borderBottomColor: theme.border, borderBottomWidth: StyleSheet.hairlineWidth }]}>
      <MaterialIcons name={icon} size={20} color={theme.muted} />
      <View style={styles.fieldCopy}>
        <Text style={[styles.fieldLabel, { color: theme.muted }]}>{label}</Text>
        <Text numberOfLines={1} style={[styles.infoValue, { color: theme.foreground }]}>{value}</Text>
      </View>
    </View>
  );
}

function EditField({ icon, label, value, onChangeText, focused, onFocus, theme, keyboardType }: { icon: keyof typeof MaterialIcons.glyphMap; label: string; value: string; onChangeText: (value: string) => void; focused: boolean; onFocus: () => void; theme: ReturnType<typeof useTheme>["theme"]; keyboardType?: "default" | "phone-pad" }) {
  return (
    <View style={[styles.editFieldWrap, { borderBottomColor: theme.border, borderBottomWidth: StyleSheet.hairlineWidth }]}>
      <View style={styles.fieldIcon}><MaterialIcons name={icon} size={20} color={theme.muted} /></View>
      <View style={styles.fieldCopy}>
        <Text style={[styles.fieldLabel, { color: theme.muted }]}>{label}</Text>
        <TextInput value={value} onChangeText={onChangeText} onFocus={onFocus} onBlur={() => {}} keyboardType={keyboardType} placeholder={label} placeholderTextColor={theme.muted} style={[styles.formInput, { color: theme.foreground, backgroundColor: theme.input, borderColor: focused ? theme.primary : theme.border }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  page: { flex: 1, width: "100%", maxWidth: 640, alignSelf: "center" },
  editButton: { minWidth: 76, height: 40, borderWidth: 1, borderRadius: 20, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  editButtonText: { fontSize: 13, fontWeight: "600" },
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 100 },
  identity: { alignItems: "center", paddingTop: 8, paddingBottom: 18 },
  avatarPressable: { position: "relative", marginBottom: 12 },
  avatar: { width: 84, height: 84, borderRadius: 42 },
  avatarFallback: { alignItems: "center", justifyContent: "center" },
  avatarInitials: { fontSize: 26, fontWeight: "700" },
  cameraBadge: { position: "absolute", right: -2, bottom: -2, width: 30, height: 30, borderRadius: 15, borderWidth: 3, alignItems: "center", justifyContent: "center" },
  changePhotoButton: { minHeight: 28, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, marginTop: -7, marginBottom: 8 },
  changePhotoText: { fontSize: 13, fontWeight: "600" },
  identityName: { fontSize: 20, fontWeight: "700", marginBottom: 3 },
  identityEmail: { fontSize: 13 },
  notice: { textAlign: "center", fontSize: 13, marginBottom: 10 },
  statsCard: { minHeight: 76, borderRadius: 16, borderWidth: 1, flexDirection: "row", alignItems: "center", paddingVertical: 12, marginBottom: 18 },
  stat: { flex: 1, alignItems: "center", gap: 2 },
  statValue: { fontSize: 20, lineHeight: 27, fontWeight: "700" },
  statLabel: { fontSize: 12 },
  statDivider: { width: StyleSheet.hairlineWidth, height: 36 },
  sectionHeading: { fontSize: 12, fontWeight: "600", letterSpacing: 0.8, marginTop: 4, marginBottom: 8 },
  infoCard: { borderRadius: 16, borderWidth: 1, overflow: "hidden", marginBottom: 16 },
  infoRow: { minHeight: 60, flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingVertical: 10 },
  fieldCopy: { flex: 1, gap: 3 },
  fieldLabel: { fontSize: 12 },
  infoValue: { fontSize: 14, fontWeight: "500" },
  editFieldWrap: { minHeight: 74, flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingVertical: 10 },
  fieldIcon: { width: 20 },
  formInput: { minHeight: 40, borderRadius: 9, borderWidth: 1.5, paddingHorizontal: 11, fontSize: 14 },
  emailField: { minHeight: 40, borderRadius: 9, borderWidth: 1, paddingHorizontal: 11, flexDirection: "row", alignItems: "center", gap: 8 },
  emailValue: { flex: 1, fontSize: 14 },
  helperText: { fontSize: 11, marginTop: 3 },
  accountRow: { minHeight: 54, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  accountLabel: { flex: 1, fontSize: 14, fontWeight: "500" },
  passwordForm: { padding: 14, gap: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  passwordInput: { minHeight: 44, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, fontSize: 14 },
  passwordButton: { minHeight: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  logoutButton: { minHeight: 48, borderWidth: 1, borderRadius: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 2 },
  logoutText: { fontSize: 14, fontWeight: "600" },
  footer: { marginBottom: 62, paddingHorizontal: 20, paddingTop: 14, paddingBottom: Platform.OS === "ios" ? 12 : 14, borderTopWidth: 1 },
  saveButton: { height: 48, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  saveText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
  cancelButton: { height: 34, alignItems: "center", justifyContent: "center", marginTop: 3 },
  cancelText: { fontSize: 13, fontWeight: "500" },
});
