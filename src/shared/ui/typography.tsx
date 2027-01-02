import { forwardRef } from "react";
import {
  Text as NativeText,
  TextInput as NativeInput,
  StyleSheet,
  type TextProps,
  type TextInputProps,
  type StyleProp,
  type TextStyle,
} from "react-native";

export const sectionHeadingFont = "Poppins_800ExtraBold";

export function poppinsStyle(style?: StyleProp<TextStyle>) {
  const { fontWeight, fontFamily } = StyleSheet.flatten(style) ?? {};
  if (fontFamily && !fontFamily.startsWith("Poppins_")) return style;
  const weight = fontWeight === "bold" ? 700 : Number(fontWeight);
  const face =
    fontFamily ??
    (weight >= 800
      ? "Poppins_800ExtraBold"
      : weight >= 700
        ? "Poppins_700Bold"
        : weight >= 600
          ? "Poppins_600SemiBold"
          : weight >= 500
            ? "Poppins_500Medium"
            : "Poppins_400Regular");
  // Android otherwise synthesizes a second weight on top of the chosen font file.
  return [style, { fontFamily: face, fontWeight: "normal" as const }];
}
export type Text = NativeText;
export type TextInput = NativeInput;
export const Text = forwardRef<NativeText, TextProps>(function Text(
  { style, ...props },
  ref,
) {
  return <NativeText ref={ref} {...props} style={poppinsStyle(style)} />;
});
export const TextInput = forwardRef<NativeInput, TextInputProps>(
  function TextInput({ style, ...props }, ref) {
    return <NativeInput ref={ref} {...props} style={poppinsStyle(style)} />;
  },
);
