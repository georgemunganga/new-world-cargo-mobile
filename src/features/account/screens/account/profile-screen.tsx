import { ProfileAvatar } from "../../components/profile-avatar";
import { useQueryClient } from "@tanstack/react-query";
import { customerQueries } from "@/src/features/data/customer-queries";
import { minimumTouchTarget } from "@/src/shared/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { Text } from "@/src/shared/ui/typography";
import { router } from "expo-router";
import { MobileInput } from "@/src/features/forms/mobile-input";
import { CustomerBottomDrawer } from "@/src/shared/ui/customer-bottom-drawer";
import { AppIcon } from "@/src/shared/ui/app-icon";
import {
  IconButton,
  PrimaryButton,
  Screen,
  SecondaryButton,
} from "@/src/shared/ui/nwc-ui";
import { AuthPasswordInput } from "@/src/features/auth/components/auth-shell";
import { isValidPhoneInput } from "@/src/domain/auth/auth-flow";
import {
  cameraService,
  type PickedImage,
} from "@/src/infrastructure/device/camera-service";
import { useProfilePhoto } from "@/src/features/account/hooks/use-profile-photo";
import { useCustomerAuth } from "@/src/features/auth/state/customer-auth";
import { useAppToast } from "@/src/shared/ui/app-toast";

export default function AccountSettingsScreen() {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const { customer, updateProfile, changePassword } = useCustomerAuth();
  const photo = useProfilePhoto();
  const { profile } = photo;
  const queryClient = useQueryClient();
  const toast = useAppToast();
  const [name, setName] = useState(customer?.name ?? "");
  const [phone, setPhone] = useState(customer?.phone ?? "");
  const [email, setEmail] = useState(customer?.email ?? "");
  const [photoOpen, setPhotoOpen] = useState(false);
  const [preview, setPreview] = useState<PickedImage | null>(null);
  const [picking, setPicking] = useState(false);
  const [pickerError, setPickerError] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const uploading = photo.status === "uploading";
  const [saving, setSaving] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  useEffect(() => {
    setName(customer?.name ?? "");
    setPhone(customer?.phone ?? "");
    setEmail(customer?.email ?? "");
  }, [customer?.id, customer?.name, customer?.phone, customer?.email]);
  const phoneChanged = phone.trim() !== (customer?.phone ?? "").trim();
  const invalidName = name.trim().split(/\s+/)[0].length < 2;
  const invalidPhone = phoneChanged && !isValidPhoneInput(phone);
  const changed = name.trim() !== (customer?.name ?? "").trim() || phoneChanged;
  const save = async () => {
    if (saving || !changed || invalidName || invalidPhone) return;
    setSaving(true);
    try {
      await updateProfile({ name, phone, email });
      void queryClient.invalidateQueries({
        queryKey: customerQueries.profile.queryKey,
      });
      toast.success("Profile saved.");
    } catch {
      toast.error("Could not save your profile. Please try again.");
    } finally {
      setSaving(false);
    }
  };
  const choosePhoto = async (source: "camera" | "library") => {
    if (picking || uploading) return;
    setPicking(true);
    setPickerError("");
    photo.resetError();
    try {
      const result = await cameraService.profilePhoto(source);
      if (result.ok) setPreview(result.value);
      else if (result.reason !== "cancelled") setPickerError(result.message);
    } finally {
      setPicking(false);
    }
  };
  const closePhoto = () => {
    if (uploading || picking) return;
    setPreview(null);
    setPhotoOpen(false);
    setPickerError("");
    photo.resetError();
  };
  const avatar =
    profile && profile.id === customer?.id
      ? profile.avatarUrl
      : customer?.avatarUrl;
  const closePassword = () => {
    setPasswordOpen(false);
    setCurrentPassword("");
    setNewPassword("");
    setPasswordError("");
  };
  return (
    <Screen>
      <View style={styles.page}>
        <View style={styles.header}>
          <IconButton
            label="Go back"
            icon="arrow-left"
            onPress={() => router.back()}
          />
          <Text style={styles.title}>Edit Profile</Text>
          <View style={{ width: 44 }} />
        </View>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
        >
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Change profile photo"
            disabled={saving}
            onPress={() => setPhotoOpen(true)}
            style={[styles.avatar, minimumTouchTarget]}
          >
            <ProfileAvatar name={name} uri={avatar} size={100} />
            <View style={styles.camera}>
              <AppIcon
                name="camera-outline"
                size={19}
                color={nwcColors.foreground}
              />
            </View>
          </TouchableOpacity>
          <View style={styles.fields}>
            <MobileInput
              label="Full name"
              value={name}
              blurError={
                invalidName
                  ? "Enter a first name with at least two letters."
                  : undefined
              }
              onChangeText={setName}
              autoCapitalize="words"
            />
            <MobileInput
              label="Phone number"
              value={phone}
              blurError={
                invalidPhone
                  ? "Enter a 10-digit local number or use +260."
                  : undefined
              }
              onChangeText={setPhone}
              action={false}
              keyboardType="phone-pad"
            />
            <MobileInput
              label="Sign-in email"
              value={email}
              editable={false}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>
          <PrimaryButton
            label="Save changes"
            loading={saving}
            disabled={saving || !changed || invalidName || invalidPhone}
            onPress={save}
          />
          <SecondaryButton
            label="Change password"
            icon="lock-outline"
            onPress={() => setPasswordOpen(true)}
          />
        </ScrollView>
        <CustomerBottomDrawer
          visible={photoOpen}
          title="Profile photo"
          initialSnap="expanded"
          onDismiss={closePhoto}
          footer={
            preview ? (
              <PrimaryButton
                label="Save photo"
                loading={uploading}
                disabled={picking || uploading}
                onPress={async () => {
                  if (!preview || picking || uploading) return;
                  const saved = await photo.upload(preview);
                  if (saved) {
                    setPreview(null);
                    setPhotoOpen(false);
                    toast.success("Profile photo saved.");
                  }
                }}
              />
            ) : undefined
          }
        >
          <View style={{ alignSelf: "center", paddingVertical: 16 }}>
            <ProfileAvatar
              name={name}
              uri={preview?.uri ?? avatar}
              size={180}
            />
          </View>
          {!!(pickerError || photo.errorMessage) && (
            <Text accessibilityRole="alert" style={styles.error}>
              {pickerError || photo.errorMessage}
            </Text>
          )}
          <SecondaryButton
            label="Choose from photos"
            disabled={picking || uploading}
            onPress={() => choosePhoto("library")}
          />
          <SecondaryButton
            label="Take a photo"
            icon="camera-outline"
            disabled={picking || uploading}
            onPress={() => choosePhoto("camera")}
          />
          {preview && (
            <SecondaryButton
              label="Discard changes"
              disabled={picking || uploading}
              onPress={closePhoto}
            />
          )}
        </CustomerBottomDrawer>
        <CustomerBottomDrawer
          visible={passwordOpen}
          title="Change password"
          initialSnap="half"
          onDismiss={() => {
            if (!changingPassword) closePassword();
          }}
          footer={
            <PrimaryButton
              label="Save password"
              loading={changingPassword}
              disabled={
                changingPassword || !currentPassword || newPassword.length < 8
              }
              onPress={async () => {
                if (changingPassword) return;
                setChangingPassword(true);
                const success = await changePassword(
                  currentPassword,
                  newPassword,
                );
                setChangingPassword(false);
                if (success) {
                  closePassword();
                  toast.success("Password changed.");
                } else {
                  setPasswordError(
                    "Could not change your password. Check your details and try again.",
                  );
                }
              }}
            />
          }
        >
          {!!passwordError && (
            <Text accessibilityRole="alert" style={styles.error}>
              {passwordError}
            </Text>
          )}
          <AuthPasswordInput
            label="Current password"
            value={currentPassword}
            onChangeText={setCurrentPassword}
          />
          <AuthPasswordInput
            label="New password"
            value={newPassword}
            onChangeText={setNewPassword}
          />
          <Text
            style={{
              fontFamily: "Poppins_500Medium",
              fontSize: 13,
              color: nwcColors.muted,
            }}
          >
            Use at least 8 characters.
          </Text>
        </CustomerBottomDrawer>
      </View>
    </Screen>
  );
}
const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    page: {
      flex: 1,
      backgroundColor: nwcColors.background,
      paddingHorizontal: 20,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 14,
    },
    title: {
      fontSize: 17,
      color: nwcColors.foreground,
      fontFamily: "Poppins_700Bold",
    },
    content: { flexGrow: 1, paddingTop: 24, paddingBottom: 32, gap: 20 },
    avatar: {
      alignSelf: "center",
      width: 100,
      height: 100,
      borderRadius: 50,
      backgroundColor: nwcColors.surfaceNavyTint,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 16,
    },
    camera: {
      position: "absolute",
      right: 0,
      bottom: 0,
      backgroundColor: nwcColors.primary,
      padding: 8,
      borderRadius: 16,
    },
    fields: {
      gap: 14,
      borderRadius: 22,
      backgroundColor: nwcColors.surface,
      padding: 16,
    },
    error: { color: nwcColors.error, fontSize: 12 },
  });
