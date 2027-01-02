import { useNwcColors } from "@/src/shared/ui/use-nwc-colors";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { Text } from "@/src/shared/ui/typography";
import { savedPayer } from "@/src/domain/saved-payer";
import { ListSkeleton } from "@/src/shared/ui/skeleton";
import { router, useLocalSearchParams } from "expo-router";
import { AppIcon } from "@/src/shared/ui/app-icon";
import { MobileMoneyFields } from "@/src/features/billing/components/mobile-money-fields";
import { CustomerBottomDrawer } from "@/src/shared/ui/customer-bottom-drawer";
import { CustomerConfirmationDialog } from "@/src/shared/ui/customer-confirmation-dialog";
import {
  Card,
  IconButton,
  PrimaryButton,
  Screen,
  SecondaryButton,
} from "@/src/shared/ui/nwc-ui";
import { useCustomerBillingAccount } from "@/src/features/billing/state/customer-billing-account";
import { isValidMobileMoneyPhone } from "@/src/domain/auth/auth-flow";
import type { MobileMoneyDetails } from "@/src/domain/billing";

export default function PaymentMethodsScreen() {
  const nwcColors = useNwcColors();

  const { from } = useLocalSearchParams<{ from?: string }>();
  const billing = useCustomerBillingAccount();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [remove, setRemove] = useState<string>();
  const [details, setDetails] = useState<MobileMoneyDetails>({
    phone: "",
    provider: "MTN",
  });
  const save = async () => {
    if (saving || !isValidMobileMoneyPhone(details.phone)) return;
    setSaving(true);
    try {
      if (await billing.addPaymentMethod("mobile", details)) {
        setOpen(false);
        setDetails({ phone: "", provider: "MTN" });
      }
    } finally {
      setSaving(false);
    }
  };
  return (
    <Screen>
      <View style={{ flex: 1, padding: 20, gap: 20 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <IconButton
            label="Go back"
            icon="arrow-left"
            onPress={() => router.back()}
          />
          <Text
            style={{
              fontSize: 22,
              fontFamily: "Poppins_600SemiBold",
              color: nwcColors.foreground,
            }}
          >
            Payment methods
          </Text>
        </View>
        <ScrollView contentContainerStyle={{ gap: 14 }}>
          {billing.methodsError ? <Text>{billing.methodsError}</Text> : null}
          {billing.actionError ? (
            <Text accessibilityRole="alert" style={{ color: nwcColors.error }}>
              {billing.actionError}
            </Text>
          ) : null}
          {billing.methodsLoading ? (
            <ListSkeleton count={2} />
          ) : !billing.methodsError &&
            !billing.paymentMethods.some((item) => item.method === "mobile") ? (
            <View
              style={{
                alignItems: "center",
                justifyContent: "center",
                paddingVertical: 48,
                gap: 12,
              }}
            >
              <View
                style={{
                  width: 80,
                  height: 80,
                  borderRadius: 28,
                  backgroundColor: nwcColors.surfaceNavyTint,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <AppIcon
                  name="wallet-outline"
                  size={36}
                  color={nwcColors.foreground}
                />
              </View>
              <Text
                style={{
                  fontFamily: "Poppins_600SemiBold",
                  fontSize: 18,
                  color: nwcColors.foreground,
                  textAlign: "center",
                }}
              >
                No payment options added
              </Text>
              <Text
                style={{
                  fontFamily: "Poppins_500Medium",
                  color: nwcColors.muted,
                  textAlign: "center",
                  lineHeight: 20,
                }}
              >
                Save a mobile money account for your next payment.
              </Text>
            </View>
          ) : null}
          {billing.paymentMethods
            .filter((item) => item.method === "mobile")
            .map((item) => (
              <Card
                key={item.id}
                style={{ gap: 12, borderRadius: 20, padding: 18 }}
              >
                <Text
                  style={{
                    fontFamily: "Poppins_700Bold",
                    color: nwcColors.foreground,
                  }}
                >
                  {item.label}
                  {item.isDefault ? " · Default" : ""}
                </Text>
                {savedPayer(item).phone ? (
                  <>
                    <Text style={{ color: nwcColors.muted }}>
                      {item.provider}
                      {" \u2022\u2022\u2022\u2022 "}
                      {savedPayer(item).phone.slice(-4)}
                    </Text>
                    {from === "payment" && (
                      <SecondaryButton
                        label="Use this method"
                        onPress={() => {
                          billing.selectSavedPaymentMethod(item.id);
                          router.back();
                        }}
                      />
                    )}
                    {!item.isDefault && (
                      <SecondaryButton
                        label="Set as default"
                        onPress={() => billing.setDefaultPaymentMethod(item.id)}
                      />
                    )}
                  </>
                ) : (
                  <Text style={{ color: nwcColors.muted }}>
                    Add this number again to use it at checkout.
                  </Text>
                )}
                {item.method !== "wallet" ? (
                  <SecondaryButton
                    label="Remove"
                    onPress={() => setRemove(item.id)}
                  />
                ) : null}
              </Card>
            ))}
          <PrimaryButton
            label="Add number"
            icon="plus"
            onPress={() => {
              billing.clearActionError();
              setOpen(true);
            }}
          />
        </ScrollView>
        <CustomerBottomDrawer
          visible={open}
          title="Add mobile money"
          detail="Enter the account to use for payments."
          initialSnap="expanded"
          onDismiss={() => {
            if (!saving) setOpen(false);
          }}
          footer={
            <PrimaryButton
              label="Save payment method"
              loading={saving}
              disabled={saving || !isValidMobileMoneyPhone(details.phone)}
              onPress={save}
            />
          }
        >
          <MobileMoneyFields value={details} onChange={setDetails} />
          {billing.actionError ? (
            <Text accessibilityRole="alert" style={{ color: nwcColors.error }}>
              {billing.actionError}
            </Text>
          ) : null}
        </CustomerBottomDrawer>
        <CustomerConfirmationDialog
          visible={Boolean(remove)}
          title="Remove payment method?"
          detail="Remove this saved mobile money account."
          approveLabel="Remove"
          tone="danger"
          onDismiss={() => setRemove(undefined)}
          onApprove={() => {
            if (remove) billing.removePaymentMethod(remove);
            setRemove(undefined);
          }}
        />
      </View>
    </Screen>
  );
}
