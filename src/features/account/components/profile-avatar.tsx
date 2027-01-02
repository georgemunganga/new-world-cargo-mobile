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
      {uri && uri !== failedUri ? (
        <Image
          key={uri}
          accessible={false}
          source={{ uri }}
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
