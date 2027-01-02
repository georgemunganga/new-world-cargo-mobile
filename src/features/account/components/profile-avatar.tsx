import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/src/infrastructure/api/client";
import { useCustomerAuth } from "@/src/features/auth/state/customer-auth";
import { useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import { Text } from "@/src/shared/ui/typography";
import { useNwcColors } from "@/src/shared/ui/use-nwc-colors";
import { AppIcon } from "@/src/shared/ui/app-icon";
import { profileInitials } from "../profile-initials";

export function ProfileAvatar({
  name,
  uri,
  size,
}: {
  name?: string;
  uri?: string;
  size: number;
}) {
  const colors = useNwcColors();
  const [failedUri, setFailedUri] = useState<string>();
  const { customer } = useCustomerAuth();
  // Only use a validated file identifier. Never forward session headers to a supplied URL.
  const id = uri?.match(
    /\/api\/v1\/files\/([a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})\/download$/i,
  )?.[1];
  const photo = useQuery({
    queryKey: ["profile-image", customer?.id, id],
    enabled: Boolean(id && customer),
    queryFn: () =>
      apiClient.get<string>("/api/v1/files/" + id + "/download", {
        profileImage: true,
        headers: { Accept: "image/jpeg,image/png,image/webp" },
      }),
    staleTime: 300000,
    gcTime: 60000,
    retry: 1,
  });
  const imageUri = id ? photo.data : uri;
  const initials = profileInitials(name);
  return (
    <View
      accessible={false}
      style={[
        styles.frame,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: colors.primary,
        },
      ]}
    >
      {initials ? (
        <Text
          adjustsFontSizeToFit
          numberOfLines={1}
          style={{
            color: colors.primaryInk,
            fontSize: size * 0.36,
            fontFamily: "Poppins_700Bold",
          }}
        >
          {initials}
        </Text>
      ) : (
        <AppIcon
          name="account-outline"
          size={size / 2}
          color={colors.primaryInk}
        />
      )}
      {imageUri && uri !== failedUri ? (
        <Image
          key={uri}
          accessible={false}
          source={{ uri: imageUri }}
          resizeMode="cover"
          onError={() => setFailedUri(uri)}
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: colors.surfaceRaised, borderRadius: size / 2 },
          ]}
        />
      ) : null}
    </View>
  );
}
const styles = StyleSheet.create({
  frame: { alignItems: "center", justifyContent: "center", overflow: "hidden" },
});
