import { RoundCheck } from "@/src/shared/ui/round-check";
import { minimumTouchTarget } from "@/src/shared/ui/touch-target";
import { useNwcColors } from "@/src/shared/ui/use-nwc-colors";
import { View, TouchableOpacity } from "react-native";
import { Text } from "@/src/shared/ui/typography";
import { MobileInput } from "@/src/features/forms/mobile-input";
import type { MobileMoneyDetails } from "@/src/domain/billing";

import {
  accountMobile,
  isValidMobileMoneyPhone,
} from "@/src/domain/auth/auth-flow";
export function MobileMoneyFields({
  value,
  onChange,
}: {
  value: MobileMoneyDetails;
  onChange: (value: MobileMoneyDetails) => void;
}) {
  const nwcColors = useNwcColors();

  return (
    <View style={{ gap: 12 }}>
      <Text
        style={{ color: nwcColors.foreground, fontFamily: "Poppins_700Bold" }}
      >
        Mobile money account
      </Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {(["MTN", "Airtel", "Zamtel"] as const).map((provider) => (
          <TouchableOpacity
            accessibilityLabel={provider}
            key={provider}
            accessibilityRole="radio"
            accessibilityState={{ checked: value.provider === provider }}
            onPress={() => onChange({ ...value, provider })}
            style={[
              {
                flex: 1,
                padding: 8,
                alignItems: "center",
                gap: 4,
                borderRadius: 14,
                backgroundColor:
                  value.provider === provider
                    ? nwcColors.surfaceAccent
                    : nwcColors.surfaceNavyTint,
              },
              minimumTouchTarget,
            ]}
          >
            <RoundCheck checked={value.provider === provider} size={18} />
            <Text
              style={{
                textAlign: "center",
                color: nwcColors.foreground,
              }}
            >
              {provider}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      <MobileInput
        label="Mobile money number"
        placeholder="0971234567 or +260971234567"
        keyboardType="phone-pad"
        onBlur={() => {
          const phone = accountMobile(value.phone);
          if (phone !== value.phone) onChange({ ...value, phone });
        }}
        value={value.phone}
        onChangeText={(phone) => onChange({ ...value, phone })}
        blurError={
          !isValidMobileMoneyPhone(accountMobile(value.phone))
            ? "Enter a Zambian mobile money number starting with 07 or 09."
            : undefined
        }
      />
      <Text style={{ color: nwcColors.muted, fontSize: 12 }}>
        Approve the payment on this phone when your provider sends a request.
      </Text>
    </View>
  );
}
