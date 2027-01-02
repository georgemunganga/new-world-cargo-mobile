import {ScrollView} from "react-native";
import { LocalWaitingMap } from "./local-waiting-map";
import { buttonRadius, minimumTouchTarget } from "@/src/shared/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { Text } from "@/src/shared/ui/typography";
import { router, useLocalSearchParams, type Href } from "expo-router";

import type { BookingService } from "@/src/domain/booking";
import { useCustomerAuth } from "@/src/features/auth/state/customer-auth";
import { repositories } from "@/src/infrastructure/repositories";
import { AppIcon, type AppIconName } from "@/src/shared/ui/app-icon";
import { Card, PrimaryButton, Screen, SecondaryButton } from "@/src/shared/ui/nwc-ui";
import {
  copyTrackingNumber,
  shareTrackingNumber,
} from "@/src/features/tracking/customer-tracking-actions";

type BookingConfirmationProps = {
  /** Service badge icon, e.g. "airplane-check" for imports. */
  service: BookingService;
  icon: AppIconName;
  title: string;
  detail: string;
  /** Clears the service draft. Runs before leaving the screen either way. */
  onReset: () => void;
  /**
   * Shared secret the customer gives the courier at handover. Stays hidden
   * until the customer asks for it, so it is not exposed by a glance at the
   * screen. Omitted until the portal contract returns it.
   */
  confirmationId?: string;
  /** Service-specific extra content, e.g. a route summary. */
  children?: ReactNode;
};

export function BookingConfirmation({
  service,
  icon,
  title,
  detail,
  onReset,
  confirmationId,
  children,
}: BookingConfirmationProps) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const params = useLocalSearchParams<{
    shipmentId?: string;
    reference?: string;
    confirmationCode?: string;
  }>();
  const { shipmentId, reference } = params;
  const code = confirmationId ?? params.confirmationCode;
  const [codeRevealed, setCodeRevealed] = useState(false);
  const [feedback, setFeedback] = useState<string>();

  const {customer}=useCustomerAuth();
  const accountId=customer?.id==null ? undefined:String(customer.id);
  const current=useRef(accountId);current.current=accountId;
  const mounted=useRef(false),leaving=useRef(false);
  const [acknowledging,setAcknowledging]=useState(false);
  useLayoutEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;};},[]);
  const isActive=()=>mounted.current && !!accountId && current.current===accountId;
  const leave = async (href: Href) => {
    if(leaving.current || !isActive()) return;
    leaving.current=true;setAcknowledging(true);
    try {
      if(shipmentId && repositories.bookings.acknowledgeSubmission &&
          !await repositories.bookings.acknowledgeSubmission({customerId:accountId!,service,isActive},shipmentId))
        throw Error("Check the original booking before continuing.");
      if(!isActive()) return;
      onReset();
      router.replace(href);
    } catch {
      if(isActive()) setFeedback("Your booking is safe. Check Current orders before booking again.");
    } finally {leaving.current=false;if(isActive()) setAcknowledging(false);}
  };
  const copy = async () => {
    if (!reference) return;
    setFeedback((await copyTrackingNumber(reference)).message);
  };
  const share = async () => {
    if (!reference) return;
    setFeedback((await shareTrackingNumber(reference)).message);
  };

  const receipt = (<>
        {reference ? (
          <Card style={styles.card}>
            <Text style={styles.cardLabel}>Tracking ID</Text>
            <Text selectable style={styles.tracking}>
              {reference}
            </Text>
            <Text style={styles.cardHint}>
              Use this any time to track your parcel or check its status.
            </Text>
            <View style={styles.referenceActions}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Copy tracking ID"
                activeOpacity={0.74}
                onPress={copy}
                style={[styles.referenceAction, minimumTouchTarget]}
              >
                <AppIcon
                  name="content-copy"
                  size={17}
                  color={nwcColors.foreground}
                />
                <Text style={styles.referenceActionText}>Copy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Share tracking ID"
                activeOpacity={0.74}
                onPress={share}
                style={[styles.referenceAction, minimumTouchTarget]}
              >
                <AppIcon
                  name="share-variant-outline"
                  size={17}
                  color={nwcColors.foreground}
                />
                <Text style={styles.referenceActionText}>Share</Text>
              </TouchableOpacity>
            </View>
            {feedback ? (
              <Text accessibilityRole="alert" style={styles.feedback}>
                {feedback}
              </Text>
            ) : null}
          </Card>
        ) : null}

        {code ? (
          <Card style={styles.card}>
            <Text style={styles.cardLabel}>Confirmation code</Text>
            {codeRevealed ? (
              <Text selectable style={styles.code}>
                {code}
              </Text>
            ) : (
              <Text style={styles.codeHidden}>••••••</Text>
            )}
            <Text style={styles.cardHint}>
              Give this code to the Newworld Cargo team member at collection.
              Only you and Newworld Cargo have it.
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={
                codeRevealed
                  ? "Hide confirmation code"
                  : "Reveal confirmation code"
              }
              accessibilityState={{ expanded: codeRevealed }}
              activeOpacity={0.74}
              onPress={() => setCodeRevealed((shown) => !shown)}
              style={[styles.revealAction, minimumTouchTarget]}
            >
              <AppIcon
                name={codeRevealed ? "eye-off-outline" : "eye-outline"}
                size={17}
                color={nwcColors.primaryInk}
              />
              <Text style={styles.revealText}>
                {codeRevealed ? "Hide code" : "Reveal code"}
              </Text>
            </TouchableOpacity>
          </Card>
        ) : null}

  </>);
  if (service === "local" && shipmentId) {
    return <LocalWaitingMap shipmentId={shipmentId} busy={acknowledging}
      onHome={() => void leave("/" as Href)}
      onOpen={() => void leave(("/shipments/" + shipmentId) as Href)}>
      {receipt}
    </LocalWaitingMap>;
  }
  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.screen}>
        <View style={styles.hero}>
          <View style={styles.successIcon}>
            <AppIcon name={icon} size={34} color={nwcColors.primaryInk} />
          </View>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.detail}>{detail}</Text>
        </View>

        {receipt}
        {children}

        <View style={styles.actions}>
          <PrimaryButton
            disabled={acknowledging}
            label={service==="intercity" && shipmentId ? "Track order" : shipmentId?.startsWith("booking-") ? "Open booking" : shipmentId ? "Open shipment" : "View shipments"}
            icon="package-variant-closed"
            onPress={() =>
              void leave(
                (shipmentId
                  ? `/shipments/${shipmentId}`
                  : "/shipments") as Href,
              )
            }
          />
          <SecondaryButton
            disabled={acknowledging}
            label="Back to Home"
            onPress={() => void leave("/" as Href)}
          />
        </View>
      </ScrollView>
    </Screen>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    screen: {
      flexGrow: 1,
      paddingTop:24,
      backgroundColor: nwcColors.background,
      justifyContent: "center",
      paddingHorizontal: 24,
      paddingBottom: 26,
      gap: 18,
    },
    hero: { alignItems: "center", gap: 10, marginBottom: 6 },
    successIcon: {
      width: 78,
      height: 78,
      borderRadius: 28,
      backgroundColor: nwcColors.primary,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 10,
    },
    title: {
      color: nwcColors.foreground,
      fontSize: 29,
      lineHeight: 37,
      fontWeight: "800",
      letterSpacing: -0.4,
      textAlign: "center",
    },
    detail: {
      color: nwcColors.muted,
      fontSize: 15,
      lineHeight: 22,
      fontWeight: "500",
      textAlign: "center",
      maxWidth: 360,
    },
    card: { gap: 7 },
    cardLabel: {
      color: nwcColors.muted,
      fontSize: 12,
      lineHeight: 16,
      fontWeight: "800",
      letterSpacing: 0.5,
      textTransform: "uppercase",
    },
    cardHint: {
      color: nwcColors.muted,
      fontSize: 12,
      lineHeight: 18,
      fontWeight: "600",
    },
    tracking: {
      color: nwcColors.foreground,
      fontSize: 20,
      lineHeight: 26,
      fontWeight: "800",
      letterSpacing: 0.4,
    },
    code: {
      color: nwcColors.foreground,
      fontSize: 26,
      lineHeight: 33,
      fontWeight: "800",
      letterSpacing: 4,
    },
    codeHidden: {
      color: nwcColors.muted,
      fontSize: 26,
      lineHeight: 33,
      fontWeight: "800",
      letterSpacing: 4,
    },
    referenceActions: { flexDirection: "row", gap: 8, marginTop: 2 },
    referenceAction: {
      minHeight: 44,
      flex: 1,
      borderRadius: buttonRadius,
      backgroundColor: nwcColors.surfaceRaised,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },
    referenceActionText: {
      color: nwcColors.foreground,
      fontSize: 12,
      lineHeight: 17,
      fontWeight: "800",
    },
    revealAction: {
      minHeight: 44,
      borderRadius: buttonRadius,
      backgroundColor: nwcColors.primary,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 7,
      marginTop: 2,
    },
    revealText: {
      color: nwcColors.primaryInk,
      fontSize: 13,
      lineHeight: 18,
      fontWeight: "800",
    },
    feedback: {
      color: nwcColors.info,
      fontSize: 11,
      lineHeight: 16,
      fontWeight: "700",
    },
    actions: { gap: 10, marginTop: 6 },
  });
