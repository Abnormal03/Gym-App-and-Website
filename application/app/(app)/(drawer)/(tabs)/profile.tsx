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
  useWindowDimensions,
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
  const { width } = useWindowDimensions();
  const isDesktop = Platform.OS === "web" && width >= 1100;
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
  const [validationError, setValidationError] = useState<string | null>(null);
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
      setValidationError("Name cannot be empty.");
      if (Platform.OS !== "web") Alert.alert("Validation", "Name cannot be empty");
      return;
    }
    setValidationError(null);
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
    setValidationError(null);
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
      router.replace(Platform.OS === "web" ? "/" : "/(auth)/login");
    });
  };

  const memberSince = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString("en-US", { month: "short", year: "numeric" })
    : "—";

  if (isDesktop) {
    return (
      <DesktopProfilePage
        theme={theme}
        user={user}
        name={name}
        phone={phone}
        editing={editing}
        saving={saving}
        loading={loading}
        error={error ?? validationError}
        success={success}
        showPassword={showPassword}
        currentPassword={currentPassword}
        newPassword={newPassword}
        confirmPassword={confirmPassword}
        savingPass={savingPass}
        passError={passError}
        memberSince={memberSince}
        onEdit={() => { setEditing(true); setFocusedField("name"); }}
        onCancelEdit={cancelEdit}
        onNameChange={(value) => { setName(value); setValidationError(null); }}
        onPhoneChange={setPhone}
        onSave={() => void handleSave()}
        onPhoto={() => setOpenPhoto(true)}
        onClosePhoto={() => setOpenPhoto(false)}
        onPhotoUploaded={loadUser}
        openPhoto={openPhoto}
        onTogglePassword={() => setShowPassword((current) => !current)}
        onCurrentPasswordChange={setCurrentPassword}
        onNewPasswordChange={setNewPassword}
        onConfirmPasswordChange={setConfirmPassword}
        onChangePassword={() => void handleChangePassword()}
        onSettings={() => router.push("/settings")}
      />
    );
  }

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

type DesktopProfileUser = ReturnType<typeof useProfile>["user"];

function DesktopProfilePage({
  theme,
  user,
  name,
  phone,
  editing,
  saving,
  loading,
  error,
  success,
  showPassword,
  currentPassword,
  newPassword,
  confirmPassword,
  savingPass,
  passError,
  memberSince,
  onEdit,
  onCancelEdit,
  onNameChange,
  onPhoneChange,
  onSave,
  onPhoto,
  onClosePhoto,
  onPhotoUploaded,
  openPhoto,
  onTogglePassword,
  onCurrentPasswordChange,
  onNewPasswordChange,
  onConfirmPasswordChange,
  onChangePassword,
  onSettings,
}: {
  theme: ReturnType<typeof useTheme>["theme"];
  user: DesktopProfileUser;
  name: string;
  phone: string;
  editing: boolean;
  saving: boolean;
  loading: boolean;
  error: string | null;
  success: string | null;
  showPassword: boolean;
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
  savingPass: boolean;
  passError: string | null;
  memberSince: string;
  onEdit: () => void;
  onCancelEdit: () => void;
  onNameChange: (value: string) => void;
  onPhoneChange: (value: string) => void;
  onSave: () => void;
  onPhoto: () => void;
  onClosePhoto: () => void;
  onPhotoUploaded: () => Promise<void>;
  openPhoto: boolean;
  onTogglePassword: () => void;
  onCurrentPasswordChange: (value: string) => void;
  onNewPasswordChange: (value: string) => void;
  onConfirmPasswordChange: (value: string) => void;
  onChangePassword: () => void;
  onSettings: () => void;
}) {
  const { width } = useWindowDimensions();
  const compact = width < 2600;
  const initials = getInitials(user?.name);

  return (
    <SafeAreaView edges={["top"]} style={[styles.safe, { backgroundColor: theme.background }]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={[styles.desktopPage, compact && styles.desktopPageCompact]}>
          <View style={styles.desktopMain}>
            <View style={[styles.desktopPageHeading, compact && styles.desktopPageHeadingCompact]}>
              <Text style={[styles.desktopTitle, compact && styles.desktopTitleCompact, { color: theme.foreground }]}>{editing ? "Edit profile" : "Profile"}</Text>
              {editing ? <Text style={[styles.desktopSubtitle, { color: theme.muted }]}>Update how you appear to providers and the community.</Text> : null}
            </View>

            <ScrollView contentContainerStyle={[styles.desktopScrollContent, compact && styles.desktopScrollContentCompact]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {editing ? (
                <View style={[styles.desktopEditCard, compact && styles.desktopEditCardCompact, { backgroundColor: theme.card, borderColor: theme.border }]}>
                  <View style={[styles.desktopPhotoRow, compact && styles.desktopPhotoRowCompact]}>
                    <Pressable onPress={onPhoto} accessibilityRole="button" accessibilityLabel="Change profile photo" style={styles.desktopAvatarPressable}>
                      {user?.photoUrl ? <Image source={{ uri: user.photoUrl }} style={[styles.desktopAvatar, compact && styles.desktopAvatarCompact]} /> : (
                        <View style={[styles.desktopAvatar, compact && styles.desktopAvatarCompact, styles.avatarFallback, { backgroundColor: `${theme.primary}18` }]}>
                          <Text style={[styles.desktopAvatarInitials, compact && styles.desktopAvatarInitialsCompact, { color: theme.primary }]}>{initials}</Text>
                        </View>
                      )}
                      <View style={[styles.cameraBadge, { backgroundColor: theme.primary, borderColor: theme.card }]}>
                        <MaterialIcons name="photo-camera" size={15} color="#FFFFFF" />
                      </View>
                    </Pressable>
                    <Pressable onPress={onPhoto} accessibilityRole="button">
                      <Text style={[styles.desktopChangePhoto, compact && styles.desktopChangePhotoCompact, { color: theme.primary }]}>Change photo</Text>
                    </Pressable>
                  </View>

                  {error || success ? <Text style={[styles.desktopNotice, { color: error ? theme.error : theme.success }]}>{error ?? success}</Text> : null}
                  <View style={[styles.desktopFormFields, compact && styles.desktopFormFieldsCompact]}>
                    <EditField icon="person-outline" label="Full name" value={name} onChangeText={onNameChange} focused={false} onFocus={() => undefined} theme={theme} desktop compact={compact} />
                    <EditField icon="call" label="Phone" value={phone} onChangeText={onPhoneChange} focused={false} onFocus={() => undefined} theme={theme} keyboardType="phone-pad" desktop compact={compact} />
                    <View style={styles.desktopEmailFieldWrap}>
                      <Text style={[styles.desktopFieldLabel, { color: theme.foreground }]}>Email</Text>
                      <View style={[styles.desktopEmailField, compact && styles.desktopEmailFieldCompact, { backgroundColor: `${theme.primary}18`, borderColor: theme.border }]}>
                        <Text numberOfLines={1} style={[styles.desktopEmailValue, compact && styles.desktopEmailValueCompact, { color: theme.muted }]}>{user?.email ?? ""}</Text>
                        <MaterialIcons name="lock-outline" size={20} color={theme.muted} />
                      </View>
                      <Text style={[styles.desktopHelperText, compact && styles.desktopHelperTextCompact, { color: theme.muted }]}>Email can't be changed.</Text>
                    </View>
                  </View>

                  <View style={[styles.desktopFormFooter, compact && styles.desktopFormFooterCompact, { borderTopColor: theme.border }]}>
                    <Pressable accessibilityRole="button" onPress={onCancelEdit} style={[styles.desktopCancelButton, compact && styles.desktopCancelButtonCompact, { borderColor: theme.border }]}>
                      <Text style={[styles.desktopCancelText, compact && styles.desktopCancelTextCompact, { color: theme.foreground }]}>Cancel</Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" onPress={onSave} disabled={saving} style={[styles.desktopSaveButton, compact && styles.desktopSaveButtonCompact, { backgroundColor: theme.primary, opacity: saving ? 0.7 : 1 }]}>
                      {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={[styles.desktopSaveText, compact && styles.desktopSaveTextCompact]}>Save changes</Text>}
                    </Pressable>
                  </View>
                </View>
              ) : (
                <>
                  <View style={[styles.desktopIdentityCard, compact && styles.desktopIdentityCardCompact, { backgroundColor: theme.card, borderColor: theme.border }]}>
                    <View style={[styles.desktopAvatar, compact && styles.desktopAvatarCompact, styles.avatarFallback, { backgroundColor: `${theme.primary}18` }]}>
                      {user?.photoUrl ? <Image source={{ uri: user.photoUrl }} style={[styles.desktopAvatar, compact && styles.desktopAvatarCompact]} /> : <Text style={[styles.desktopAvatarInitials, compact && styles.desktopAvatarInitialsCompact, { color: theme.primary }]}>{initials}</Text>}
                    </View>
                    <View style={styles.desktopIdentityCopy}>
                      <Text numberOfLines={1} style={[styles.desktopIdentityName, compact && styles.desktopIdentityNameCompact, { color: theme.foreground }]}>{user?.name ?? "Member"}</Text>
                      <Text numberOfLines={1} style={[styles.desktopIdentityEmail, compact && styles.desktopIdentityEmailCompact, { color: theme.muted }]}>{user?.email ?? ""}</Text>
                    </View>
                    <Pressable accessibilityRole="button" onPress={onEdit} style={[styles.desktopEditButton, compact && styles.desktopEditButtonCompact, { borderColor: theme.border }]}>
                      <MaterialIcons name="edit" size={21} color={theme.foreground} />
                      <Text style={[styles.desktopEditButtonText, compact && styles.desktopEditButtonTextCompact, { color: theme.foreground }]}>Edit profile</Text>
                    </Pressable>
                  </View>

                  <View style={[styles.desktopStatsRow, compact && styles.desktopStatsRowCompact]}>
                    <DesktopStat value={String(user?.totalBookings ?? "—")} label="Bookings" theme={theme} compact={compact} />
                    <DesktopStat value={memberSince} label="Member since" theme={theme} compact={compact} />
                    <DesktopStat value={user?.phone ? "Added" : "Not added"} label="Phone" theme={theme} compact={compact} />
                  </View>

                  <View style={[styles.desktopInfoCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
                    <Text style={[styles.desktopCardHeading, compact && styles.desktopCardHeadingCompact, { color: theme.foreground }]}>Personal information</Text>
                    <InfoRow icon="person-outline" label="Full name" value={user?.name ?? "—"} theme={theme} desktop compact={compact} />
                    <InfoRow icon="call" label="Phone" value={user?.phone || "—"} theme={theme} desktop compact={compact} />
                    <InfoRow icon="mail-outline" label="Email" value={user?.email ?? "—"} theme={theme} last desktop compact={compact} />
                  </View>

                  <View style={[styles.desktopInfoCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
                    <Text style={[styles.desktopCardHeading, compact && styles.desktopCardHeadingCompact, { color: theme.foreground }]}>Account</Text>
                    <Pressable onPress={onTogglePassword} style={[styles.desktopAccountRow, { borderTopColor: theme.border }]}>
                      <MaterialIcons name="lock-outline" size={22} color={theme.foreground} />
                      <Text style={[styles.desktopAccountLabel, { color: theme.foreground }]}>Change password</Text>
                      <MaterialIcons name={showPassword ? "expand-less" : "chevron-right"} size={23} color={theme.muted} />
                    </Pressable>
                    {showPassword ? (
                      <View style={styles.desktopPasswordForm}>
                        {[{ value: currentPassword, set: onCurrentPasswordChange, placeholder: "Current password" }, { value: newPassword, set: onNewPasswordChange, placeholder: "New password" }, { value: confirmPassword, set: onConfirmPasswordChange, placeholder: "Confirm new password" }].map((field) => (
                          <TextInput key={field.placeholder} value={field.value} onChangeText={field.set} secureTextEntry placeholder={field.placeholder} placeholderTextColor={theme.muted} style={[styles.desktopPasswordInput, { color: theme.foreground, backgroundColor: theme.input, borderColor: theme.border }]} />
                        ))}
                        {passError ? <Text style={{ color: theme.error }}>{passError}</Text> : null}
                        <Pressable onPress={onChangePassword} disabled={savingPass} style={[styles.desktopSaveButton, { backgroundColor: theme.primary }]}>
                          {savingPass ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.desktopSaveText}>Update password</Text>}
                        </Pressable>
                      </View>
                    ) : null}
                    <Pressable onPress={onSettings} style={[styles.desktopAccountRow, { borderTopColor: theme.border }]}>
                      <MaterialIcons name="notifications-none" size={22} color={theme.foreground} />
                      <Text style={[styles.desktopAccountLabel, { color: theme.foreground }]}>Notification settings</Text>
                      <MaterialIcons name="chevron-right" size={23} color={theme.muted} />
                    </Pressable>
                  </View>
                  {success ? <Text style={[styles.desktopNotice, { color: theme.success }]}>{success}</Text> : null}
                </>
              )}
            </ScrollView>
          </View>
        </View>

        {editing && openPhoto ? <ProfilePicture user={user} onClose={onClosePhoto} onUploaded={onPhotoUploaded} profileLoading={loading} /> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function DesktopStat({ value, label, theme, compact }: { value: string; label: string; theme: ReturnType<typeof useTheme>["theme"]; compact: boolean }) {
  return (
    <View style={[styles.desktopStat, compact && styles.desktopStatCompact, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <Text numberOfLines={1} style={[styles.desktopStatValue, compact && styles.desktopStatValueCompact, { color: theme.foreground }]}>{value}</Text>
      <Text style={[styles.desktopStatLabel, compact && styles.desktopStatLabelCompact, { color: theme.muted }]}>{label}</Text>
    </View>
  );
}

function InfoRow({ icon, label, value, theme, last = false, desktop = false, compact = false }: { icon: keyof typeof MaterialIcons.glyphMap; label: string; value: string; theme: ReturnType<typeof useTheme>["theme"]; last?: boolean; desktop?: boolean; compact?: boolean }) {
  return (
    <View style={[styles.infoRow, desktop && styles.desktopInfoRow, desktop && compact && styles.desktopInfoRowCompact, !last && { borderBottomColor: theme.border, borderBottomWidth: StyleSheet.hairlineWidth }]}>
      {!desktop ? <MaterialIcons name={icon} size={20} color={theme.muted} /> : null}
      <View style={styles.fieldCopy}>
        {desktop ? (
          <View style={styles.desktopInfoRowContent}>
            <Text style={[styles.desktopInfoLabel, compact && styles.desktopInfoLabelCompact, { color: theme.muted }]}>{label}</Text>
            <Text numberOfLines={1} style={[styles.desktopInfoValue, compact && styles.desktopInfoValueCompact, { color: theme.foreground }]}>{value}</Text>
          </View>
        ) : (
          <>
            <Text style={[styles.fieldLabel, { color: theme.muted }]}>{label}</Text>
            <Text numberOfLines={1} style={[styles.infoValue, { color: theme.foreground }]}>{value}</Text>
          </>
        )}
      </View>
    </View>
  );
}

function EditField({ icon, label, value, onChangeText, focused, onFocus, theme, keyboardType, desktop = false, compact = false }: { icon: keyof typeof MaterialIcons.glyphMap; label: string; value: string; onChangeText: (value: string) => void; focused: boolean; onFocus: () => void; theme: ReturnType<typeof useTheme>["theme"]; keyboardType?: "default" | "phone-pad"; desktop?: boolean; compact?: boolean }) {
  if (desktop) {
    return (
      <View style={styles.desktopEditFieldWrap}>
        <Text style={[styles.desktopFieldLabel, compact && styles.desktopFieldLabelCompact, { color: theme.foreground }]}>{label}</Text>
        <TextInput value={value} onChangeText={onChangeText} onFocus={onFocus} keyboardType={keyboardType} placeholder={label} placeholderTextColor={theme.muted} style={[styles.desktopFormInput, compact && styles.desktopFormInputCompact, { color: theme.foreground, backgroundColor: theme.input, borderColor: theme.primary }]} />
      </View>
    );
  }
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
  desktopPage: { flex: 1, width: "100%", maxWidth: 1960, alignSelf: "center", alignItems: "stretch", paddingTop: 48, paddingBottom: 48, paddingHorizontal: 32 },
  desktopPageCompact: { paddingTop: 36, paddingHorizontal: 24 },
  desktopMain: { width: "100%", maxWidth: 1600, minWidth: 0, alignSelf: "center" },
  desktopPageHeading: { marginBottom: 42 },
  desktopPageHeadingCompact: { marginBottom: 26 },
  desktopTitle: { fontSize: 32, lineHeight: 40, fontWeight: "800", letterSpacing: -0.5 },
  desktopTitleCompact: { fontSize: 32, lineHeight: 40 },
  desktopSubtitle: { fontSize: 16, lineHeight: 24, marginTop: 6 },
  desktopScrollContent: { paddingBottom: 48, gap: 32 },
  desktopScrollContentCompact: { paddingBottom: 32, gap: 22 },
  desktopIdentityCard: { minHeight: 260, borderWidth: 1, borderRadius: 30, paddingHorizontal: 48, paddingVertical: 40, flexDirection: "row", alignItems: "center", gap: 40 },
  desktopIdentityCardCompact: { minHeight: 172, borderRadius: 22, paddingHorizontal: 24, paddingVertical: 22, gap: 22 },
  desktopAvatar: { width: 160, height: 160, borderRadius: 80 },
  desktopAvatarCompact: { width: 112, height: 112, borderRadius: 56 },
  desktopAvatarInitials: { fontSize: 32, fontWeight: "700" },
  desktopAvatarInitialsCompact: { fontSize: 32 },
  desktopIdentityCopy: { flex: 1, minWidth: 0, gap: 4 },
  desktopIdentityName: { fontSize: 24, lineHeight: 30, fontWeight: "800" },
  desktopIdentityNameCompact: { fontSize: 24, lineHeight: 30 },
  desktopIdentityEmail: { fontSize: 16, lineHeight: 22 },
  desktopIdentityEmailCompact: { fontSize: 16, lineHeight: 22 },
  desktopEditButton: { minHeight: 82, paddingHorizontal: 30, borderWidth: 1, borderRadius: 20, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 14 },
  desktopEditButtonCompact: { minHeight: 58, paddingHorizontal: 16, borderRadius: 14, gap: 8 },
  desktopEditButtonText: { fontSize: 16, fontWeight: "600" },
  desktopEditButtonTextCompact: { fontSize: 16 },
  desktopStatsRow: { flexDirection: "row", gap: 32 },
  desktopStatsRowCompact: { gap: 16 },
  desktopStat: { flex: 1, minWidth: 0, minHeight: 170, borderWidth: 1, borderRadius: 28, paddingHorizontal: 38, paddingVertical: 28, justifyContent: "center" },
  desktopStatCompact: { minHeight: 108, borderRadius: 18, paddingHorizontal: 22, paddingVertical: 18 },
  desktopStatValue: { fontSize: 24, lineHeight: 30, fontWeight: "800" },
  desktopStatValueCompact: { fontSize: 24, lineHeight: 30 },
  desktopStatLabel: { fontSize: 14, lineHeight: 20, marginTop: 2 },
  desktopStatLabelCompact: { fontSize: 14, lineHeight: 20 },
  desktopInfoCard: { borderWidth: 1, borderRadius: 28, overflow: "hidden" },
  desktopCardHeading: { fontSize: 20, lineHeight: 28, fontWeight: "700", paddingHorizontal: 48, paddingVertical: 38 },
  desktopCardHeadingCompact: { fontSize: 20, lineHeight: 28, paddingHorizontal: 24, paddingVertical: 22 },
  desktopInfoRow: { minHeight: 96, paddingHorizontal: 48, paddingVertical: 22 },
  desktopInfoRowCompact: { minHeight: 62, paddingHorizontal: 24, paddingVertical: 14 },
  desktopInfoRowContent: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 24 },
  desktopInfoLabel: { fontSize: 14 },
  desktopInfoLabelCompact: { fontSize: 14 },
  desktopInfoValue: { maxWidth: "60%", textAlign: "right", fontSize: 16, lineHeight: 22, fontWeight: "600" },
  desktopInfoValueCompact: { fontSize: 16, lineHeight: 22 },
  desktopAccountRow: { minHeight: 78, flexDirection: "row", alignItems: "center", gap: 18, paddingHorizontal: 40, borderTopWidth: StyleSheet.hairlineWidth },
  desktopAccountLabel: { flex: 1, fontSize: 16, fontWeight: "500" },
  desktopPasswordForm: { padding: 32, gap: 14 },
  desktopPasswordInput: { minHeight: 64, borderWidth: 1, borderRadius: 12, paddingHorizontal: 18, fontSize: 16 },
  desktopEditCard: { borderWidth: 1, borderRadius: 30, paddingHorizontal: 56, paddingTop: 54, paddingBottom: 36 },
  desktopEditCardCompact: { borderRadius: 22, paddingHorizontal: 28, paddingTop: 30, paddingBottom: 24 },
  desktopPhotoRow: { minHeight: 170, flexDirection: "row", alignItems: "center", gap: 38, marginBottom: 32 },
  desktopPhotoRowCompact: { minHeight: 128, gap: 24, marginBottom: 24 },
  desktopAvatarPressable: { position: "relative" },
  desktopChangePhoto: { fontSize: 16, fontWeight: "600" },
  desktopChangePhotoCompact: { fontSize: 16 },
  desktopNotice: { fontSize: 14, lineHeight: 20, marginBottom: 18 },
  desktopFormFields: { gap: 28 },
  desktopFormFieldsCompact: { gap: 20 },
  desktopEditFieldWrap: { gap: 10 },
  desktopFieldLabel: { fontSize: 14, lineHeight: 20, fontWeight: "600" },
  desktopFieldLabelCompact: { fontSize: 14, lineHeight: 20 },
  desktopFormInput: { height: 80, borderWidth: 2, borderRadius: 20, paddingHorizontal: 28, fontSize: 16 },
  desktopFormInputCompact: { height: 56, borderRadius: 12, paddingHorizontal: 18, fontSize: 16 },
  desktopEmailFieldWrap: { gap: 10 },
  desktopEmailField: { minHeight: 80, borderWidth: 1, borderRadius: 18, paddingHorizontal: 28, flexDirection: "row", alignItems: "center", gap: 16 },
  desktopEmailFieldCompact: { minHeight: 56, borderRadius: 12, paddingHorizontal: 18, gap: 12 },
  desktopEmailValue: { flex: 1, fontSize: 16 },
  desktopEmailValueCompact: { fontSize: 16 },
  desktopHelperText: { fontSize: 14, marginTop: 1 },
  desktopHelperTextCompact: { fontSize: 14 },
  desktopFormFooter: { flexDirection: "row", justifyContent: "flex-end", gap: 18, marginTop: 44, paddingTop: 36, borderTopWidth: 1 },
  desktopFormFooterCompact: { gap: 12, marginTop: 28, paddingTop: 22 },
  desktopCancelButton: { minWidth: 164, minHeight: 80, paddingHorizontal: 26, borderWidth: 1, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  desktopCancelButtonCompact: { minWidth: 112, minHeight: 56, paddingHorizontal: 18, borderRadius: 12 },
  desktopCancelText: { fontSize: 16, fontWeight: "600" },
  desktopCancelTextCompact: { fontSize: 16 },
  desktopSaveButton: { minWidth: 256, minHeight: 80, paddingHorizontal: 30, borderRadius: 18, flexDirection: "row", alignItems: "center", justifyContent: "center" },
  desktopSaveButtonCompact: { minWidth: 176, minHeight: 56, paddingHorizontal: 18, borderRadius: 12 },
  desktopSaveText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
  desktopSaveTextCompact: { fontSize: 16 },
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
