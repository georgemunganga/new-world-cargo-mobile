import { useState } from "react";
import { View, TouchableOpacity, Keyboard } from "react-native";
import { Text } from "@/src/shared/ui/typography";
import { useCustomerBillingAccount } from "@/src/features/billing/state/customer-billing-account";
import { MobileInput } from "@/src/features/forms/mobile-input";
import { savedPayer } from "@/src/domain/saved-payer";
import {
  isValidMobileMoneyPhone,
  accountMobile,
} from "@/src/domain/auth/auth-flow";
import type { MobileMoneyDetails } from "@/src/domain/billing";
import { useNwcColors } from "@/src/shared/ui/use-nwc-colors";
import { PrimaryButton } from "@/src/shared/ui/nwc-ui";
import { AppIcon } from "@/src/shared/ui/app-icon";
import { DeliverySheet } from "./local-order-editor";

export function DeliveryPayment({ disabled = false }: { disabled?: boolean }) {
  const colors = useNwcColors();
  const [visible, setVisible] = useState(false);
  const { mobileMoney } = useCustomerBillingAccount();
  const label = isValidMobileMoneyPhone(mobileMoney.phone)
    ? mobileMoney.provider
    : "Payment";
  return (
    <>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={"Payment methods, " + label}
        disabled={disabled}
        onPress={() => setVisible(true)}
        style={{
          alignItems: "center",
          justifyContent: "center",
          gap: 2,
          paddingHorizontal: 10,
          borderRadius: 28,
          backgroundColor: colors.surfaceRaised,
          minHeight: 56,
          minWidth: 78,
        }}
      >
        <AppIcon name="wallet-outline" color={colors.foreground} size={21} />
        <Text
          style={{
            fontFamily: "Poppins_600SemiBold",
            fontSize: 11,
            color: colors.foreground,
          }}
        >
          {label}
        </Text>
      </TouchableOpacity>
      {visible && <PaymentPicker onClose={() => setVisible(false)} />}
    </>
  );
}

function PaymentPicker({ onClose }: { onClose: () => void }) {
  const billing = useCustomerBillingAccount();
  const colors = useNwcColors();
  const [choice, setChoice] = useState<MobileMoneyDetails | undefined>(
    isValidMobileMoneyPhone(billing.mobileMoney.phone)
      ? billing.mobileMoney
      : undefined,
  );
  const [error, setError] = useState(false);
  const saved = billing.paymentMethods
    .map((method) => ({ ...savedPayer(method), id: method.id }))
    .filter((item) => !!item.phone);
  const choose = (next?: MobileMoneyDetails) => {
    setError(false);
    setChoice(next);
  };
  const save = () => {
    const phone = accountMobile(choice?.phone ?? "");
    if (choice && !isValidMobileMoneyPhone(phone)) {
      setError(true);
      return;
    }
    Keyboard.dismiss();
    const selected = saved.find(
      (item) =>
        item.provider === choice?.provider &&
        accountMobile(item.phone) === phone,
    );
    if (selected) billing.selectSavedPaymentMethod(selected.id);
    else
      billing.setMobileMoney(
        choice ? { provider: choice.provider, phone } : savedPayer(),
      );
    onClose();
  };
  const option = (
    label: string,
    selected: boolean,
    onPress: () => void,
    detail?: string,
    key = label,
  ) => (
    <TouchableOpacity
      key={key}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={{
        minHeight: 56,
        flexDirection: "row",
        gap: 12,
        alignItems: "center",
        borderBottomWidth: 0.5,
        borderColor: colors.border,
      }}
    >
      <AppIcon
        name={detail ? "cellphone" : "wallet-outline"}
        size={22}
        color={colors.foreground}
      />
      <View style={{ flex: 1 }}>
        <Text
          style={{
            fontFamily: "Poppins_600SemiBold",
            color: colors.foreground,
            fontSize: 15,
          }}
        >
          {label}
        </Text>
        {detail && (
          <Text style={{ color: colors.muted, fontSize: 12 }}>{detail}</Text>
        )}
      </View>
      <View
        style={{
          height: 24,
          width: 24,
          borderRadius: 12,
          backgroundColor: selected ? colors.primary : colors.surfaceRaised,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {selected && (
          <AppIcon name="check" size={17} color={colors.primaryInk} />
        )}
      </View>
    </TouchableOpacity>
  );
  return (
    <DeliverySheet
      title="Payment methods"
      height={510}
      onClose={onClose}
      footer={
        <>
          {error && (
            <Text accessibilityRole="alert" style={{ color: colors.error }}>
              Enter a Zambian mobile money number starting with 07 or 09.
            </Text>
          )}
          <PrimaryButton label="Done" onPress={save} />
        </>
      }
    >
      <Text style={{ color: colors.muted, lineHeight: 19, fontSize: 13 }}>
        Prefill mobile money for this session. Approve payments in Bills.
      </Text>
      {choice && (
        <MobileInput
          label={choice.provider + " number"}
          keyboardType="phone-pad"
          placeholder="07 or 09"
          value={choice.phone}
          onChangeText={(phone) => choose({ ...choice, phone })}
        />
      )}
      <View>
        {option("Choose when paying", !choice, () => choose())}
        {saved.map((item) =>
          option(
            item.provider + " •••• " + item.phone.slice(-4),
            choice?.phone === item.phone && choice.provider === item.provider,
            () => choose(item),
            "Saved mobile money",
            item.id,
          ),
        )}
        {(["MTN", "Airtel", "Zamtel"] as const).map((provider) =>
          option(
            provider,
            choice?.provider === provider &&
              !saved.some(
                (item) =>
                  item.phone === choice?.phone && item.provider === provider,
              ),
            () =>
              choose({
                provider,
                phone:
                  choice?.provider === provider &&
                  !saved.some((item) => item.phone === choice.phone)
                    ? choice.phone
                    : "",
              }),
            "Mobile money",
          ),
        )}
      </View>
    </DeliverySheet>
  );
}
