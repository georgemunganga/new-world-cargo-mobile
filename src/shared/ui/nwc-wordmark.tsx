import { Image, type ImageStyle, type StyleProp } from "react-native";

const artwork = require("@/assets/images/new-world-cargo-wordmark.png");

export function NwcWordmark({ style }: { style: StyleProp<ImageStyle> }) {
  return (
    <Image
      accessibilityLabel="Newworld Cargo"
      source={artwork}
      resizeMode="contain"
      style={[{ aspectRatio: 360 / 144 }, style]}
    />
  );
}
