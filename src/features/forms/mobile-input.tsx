import { buttonRadius } from "@/src/shared/ui/touch-target";
import {
  useNwcColors,
  defaultNwcPalette as nwcColors,
  type NwcPalette,
} from "@/src/shared/ui/use-nwc-colors";
import { useState, type ReactNode } from "react";
import {
  StyleSheet,
  View,
  type TextInputProps,
} from "react-native";
import { Text, TextInput } from "@/src/shared/ui/typography";
import { AppIcon, type AppIconName } from "@/src/shared/ui/app-icon";
import { ContactPickerAction } from "@/src/features/forms/contact-picker-action";

export const createThemedStyles_mobileInputStyles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    frame: {
      minHeight: 60,
      borderRadius: buttonRadius,
      borderWidth: 1,
      borderColor: nwcColors.border,
      backgroundColor: nwcColors.surfaceRaised,
      paddingHorizontal: 16,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    multilineFrame: { borderRadius: 16 },
    text: {
      color: nwcColors.foreground,
      fontSize: 16,
      lineHeight: 24,
      fontFamily: "Poppins_500Medium",
      paddingVertical: 10,
    },
    label: {
      color: nwcColors.muted,
      fontSize: 11,
      lineHeight: 15,
      fontFamily: "Poppins_500Medium",
    },
    error: {
      color: nwcColors.error,
      fontSize: 12,
      lineHeight: 17,
      marginTop: 5,
      paddingHorizontal: 16,
    },
  });
export const mobileInputStyles =
  createThemedStyles_mobileInputStyles(nwcColors);

export function useMobileInputStyles() {
  return createThemedStyles_mobileInputStyles(useNwcColors());
}
export function MobileInput({
  label,
  error: serverError,
  blurError,
  icon,
  action,
  keepLabel = true,
  style,
  ...props
}: TextInputProps & {
  label: string;
  error?: string;
  blurError?: string;
  icon?: AppIconName;
  action?: ReactNode;
  keepLabel?: boolean;
}) {
  const nwcColors = useNwcColors();
  const mobileInputStyles = createThemedStyles_mobileInputStyles(nwcColors);

  const [focused, setFocused] = useState(false);
  const [touched, setTouched] = useState(false);
  const error = serverError || (touched && !focused ? blurError : undefined);
  const filled = Boolean(props.value?.length || props.defaultValue?.length);
  const smallLabel = keepLabel && filled;
  return (
    <View>
      <View
        style={[
          mobileInputStyles.frame,
          props.multiline && mobileInputStyles.multilineFrame,
          focused && { borderColor: nwcColors.inputFocus },
          error ? { borderColor: nwcColors.error } : null,
        ]}
      >
        {icon ? (
          <AppIcon name={icon} size={21} color={nwcColors.muted} />
        ) : null}
        <View style={{ flex: 1, paddingVertical: smallLabel ? 5 : 0 }}>
          {smallLabel ? (
            <Text style={mobileInputStyles.label}>{label}</Text>
          ) : null}
          <TextInput
            {...props}
            accessibilityLabel={props.accessibilityLabel ?? label}
            accessibilityHint={error || props.accessibilityHint}
            placeholder={label}
            placeholderTextColor={nwcColors.muted}
            style={[
              mobileInputStyles.text,
              {
                minHeight: smallLabel ? 28 : 54,
                paddingVertical: smallLabel ? 1 : 10,
              },
              props.multiline && { minHeight: 88, textAlignVertical: "top" },
              style,
            ]}
            onFocus={(event) => {
              setFocused(true);
              props.onFocus?.(event);
            }}
            onBlur={(event) => {
              setFocused(false);
              setTouched(true);
              props.onBlur?.(event);
            }}
          />
        </View>
        {action ??
          (props.keyboardType === "phone-pad" ? (
            <ContactPickerAction
              label={label}
              disabled={props.editable === false}
              onContact={(contact) => {
                setTouched(true);
                props.onChangeText?.(contact.phone);
              }}
            />
          ) : null)}
      </View>
      {error ? (
        <Text accessibilityRole="alert" style={mobileInputStyles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}
