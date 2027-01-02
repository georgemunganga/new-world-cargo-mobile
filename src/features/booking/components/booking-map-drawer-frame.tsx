import { minimumTouchTarget } from "@/src/shared/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  Animated,
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { sectionHeadingFont, Text } from "@/src/shared/ui/typography";
import { useLocalRouteSheet } from "../hooks/use-local-route-sheet";
import { useFocusEffect, router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CustomerMap } from "@/src/features/navigation/maps/customer-map";
import { IconButton, PrimaryButton, Screen } from "@/src/shared/ui/nwc-ui";
import {
  deliveryMapModeForService,
  type DeliveryMapService,
} from "@/src/domain/delivery-map";

import { useBookingDrawerSnap } from "@/src/features/booking/hooks/use-booking-drawer-snap";
import type { Address } from "@/src/domain/cargo";

type BookingMapDrawerFrameProps = {
  service: DeliveryMapService;
  serviceLabel: string;
  stepLabel: string;
  stepPosition: string;
  planner?: boolean;
  showVehicle?:boolean;
  title: string;
  detail: string;
  pickup?: Address;
  destination?: Address;
  overviewPoints?: Address[];
  routeReady: boolean;
  footer: ReactNode;
  children: ReactNode;
};

export function BookingMapDrawerFrame(props: BookingMapDrawerFrameProps) {
  return props.planner || props.service !== "custom" ? (
    <DeliveryForm {...props} />
  ) : (
    <StandardBookingFrame {...props} />
  );
}

function DeliveryForm({
  service,
  overviewPoints,
  planner,showVehicle,
  pickup,
  destination,
  routeReady,
  title,
  detail,
  children,
  footer,
}: BookingMapDrawerFrameProps) {
  const colors = useNwcColors();
  const styles = createThemedStyles_styles(colors);
  const insets = useSafeAreaInsets();
  const { snap, setSnap, sheetStyle, panHandlers, keyboardOpen, mapInset } =
    useLocalRouteSheet(false, Keyboard.dismiss, planner ? "compact" : "full",planner ? (service==="import" ? (showVehicle ? 708 : 642) : service==="custom" ? 530 : 592) + insets.bottom : undefined,planner);
  const hidden = snap === "hidden";
  useFocusEffect(
    useCallback(() => {
      if (!hidden) return;
      const back = BackHandler.addEventListener("hardwareBackPress", () => {
        setSnap("full");
        return true;
      });
      return () => back.remove();
    }, [hidden, setSnap]),
  );
  return (
    <Screen>
      <View style={styles.page}>
        <CustomerMap
          fill
          deliveryService={service}
          mode={deliveryMapModeForService(service, routeReady)}
          pickup={pickup}
          destination={destination}
          overviewPoints={overviewPoints}
          bottomInset={mapInset}
          routeReady={routeReady}
        />
        {hidden && (
          <View style={[styles.topBar, { top: 12 }]}>
            <IconButton
              label="Go back"
              icon="arrow-left"
              onPress={() => router.back()}
            />
          </View>
        )}
        {hidden && (
          <View
            style={{
              position: "absolute",
              left: 20,
              right: 20,
              bottom: Math.max(insets.bottom, 16),
              zIndex: 4,
            }}
          >
            <PrimaryButton
              label={service==="local"?"Resume delivery":"Resume booking"}
              onPress={() => setSnap("full")}
            />
          </View>
        )}
        <Animated.View
          accessibilityElementsHidden={hidden}
          importantForAccessibility={hidden ? "no-hide-descendants" : "auto"}
          pointerEvents={hidden ? "none" : "auto"}
          style={[
            styles.sheet,
            { borderTopLeftRadius: 30, borderTopRightRadius: 30 },
            sheetStyle,
          ]}
        >
          <View
            {...panHandlers}
            style={{
              flexDirection: "row",
              alignItems: "center",
              paddingHorizontal: 12,
              paddingVertical: planner ? 3 : 8,
            }}
          >
            <IconButton
              label="Go back"
              icon="arrow-left"
              onPress={() => router.back()}
            />
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={
                snap === "full" ? "Collapse form" : "Expand form"
              }
              style={[styles.handleArea, { flex: 1 }]}
              onPress={() => {
                Keyboard.dismiss();
                setSnap(snap === "full" ? "compact" : "full");
              }}
            >
              <View style={styles.grabber} />
            </TouchableOpacity>
            <IconButton
              label="Hide form"
              icon="chevron-down"
              onPress={() => {
                Keyboard.dismiss();
                setSnap("hidden");
              }}
            />
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: 20,
              paddingBottom: 20,
              gap: planner ? 10 : 16,
            }}
          >
            <View style={{ gap: 4 }}>
              <Text
                accessibilityRole="header"
                style={[styles.title, { fontSize: 24, lineHeight: 31 }]}
              >
                {title}
              </Text>
              {detail ? <Text style={styles.detail}>{detail}</Text> : null}
            </View>
            {children}
          </ScrollView>
          <View
            style={[
              styles.footer,
              {
                paddingTop: 12,
                paddingBottom: keyboardOpen ? 8 : Math.max(insets.bottom, 16),
              },
            ]}
          >
            {footer}
          </View>
        </Animated.View>
      </View>
    </Screen>
  );
}

function StandardBookingFrame({
  service,
  serviceLabel,
  stepLabel,
  stepPosition,
  title,
  detail,
  pickup,
  destination,
  overviewPoints,
  routeReady,
  footer,
  children,
}: BookingMapDrawerFrameProps) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const insets = useSafeAreaInsets();
  const { height: viewportHeight } = useWindowDimensions();
  const {
    expanded,
    sheetHeight,
    drawerTransform,
    panHandlers,
    toggleExpanded,
  } = useBookingDrawerSnap(viewportHeight, insets.top);

  // Android edge-to-edge windows do not resize for the keyboard, so
  // KeyboardAvoidingView cannot help here and the fixed-height sheet would sit
  // underneath it. Track the keyboard and lift the sheet above it instead.
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const onShow = Keyboard.addListener(showEvent, (event) =>
      setKeyboardHeight(event.endCoordinates?.height ?? 0),
    );
    const onHide = Keyboard.addListener(hideEvent, () => setKeyboardHeight(0));
    return () => {
      onShow.remove();
      onHide.remove();
    };
  }, []);
  const keyboardLift =
    keyboardHeight > 0 ? Math.max(0, keyboardHeight - insets.bottom) : 0;
  const availableHeight = Math.max(
    240,
    viewportHeight - insets.top - keyboardLift,
  );

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.page}
      >
        <CustomerMap
          fill
          mode={deliveryMapModeForService(service, routeReady)}
          deliveryService={service}
          pickup={pickup}
          destination={destination}
          overviewPoints={overviewPoints}
          routeReady={routeReady}
        />
        <View style={[styles.topBar, { top: Math.max(insets.top, 10) + 4 }]}>
          <IconButton
            label="Go back"
            icon="arrow-left"
            onPress={() => router.back()}
          />
          <View style={styles.servicePill}>
            <View style={styles.serviceDot} />
            <Text style={styles.serviceText}>{serviceLabel}</Text>
          </View>
          <View style={styles.topSpacer} />
        </View>
        <View
          style={[
            styles.sheet,
            {
              height: Math.min(sheetHeight, availableHeight),
              bottom: keyboardLift,
            },
            drawerTransform,
          ]}
        >
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`${expanded ? "Collapse" : "Expand"} ${stepLabel} drawer`}
            accessibilityHint="You can also drag this handle"
            onPress={toggleExpanded}
            activeOpacity={0.8}
            {...panHandlers}
            style={[styles.handleArea, minimumTouchTarget]}
          >
            <View style={styles.grabber} />
          </TouchableOpacity>
          <View style={styles.heading}>
            <View style={styles.stepPill}>
              <Text style={styles.stepPosition}>{stepPosition}</Text>
              <Text style={styles.stepLabel}>{stepLabel}</Text>
            </View>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.detail}>{detail}</Text>
          </View>
          <ScrollView
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.body}
          >
            {children}
          </ScrollView>
          <View
            style={[
              styles.footer,
              { paddingBottom: Math.max(insets.bottom, 16) },
            ]}
          >
            {footer}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    page: { flex: 1, backgroundColor: nwcColors.background },
    topBar: {
      position: "absolute",
      zIndex: 3,
      left: 18,
      right: 18,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    servicePill: {
      paddingVertical: 12,
      minHeight: 40,
      paddingHorizontal: 13,
      borderRadius: 8,
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
      backgroundColor: nwcColors.brandNavy,
    },
    serviceDot: {
      height: 8,
      width: 8,
      borderRadius: 4,
      backgroundColor: nwcColors.primary,
    },
    serviceText: {
      color: nwcColors.white,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_600SemiBold",
    },
    topSpacer: { width: 44, height: 44 },
    sheet: {
      position: "absolute",
      zIndex: 5,
      left: 0,
      right: 0,
      bottom: 0,
      overflow: "hidden",
      borderTopLeftRadius: 0,
      borderTopRightRadius: 36,
      backgroundColor: nwcColors.surface,
      shadowColor: nwcColors.brandNavy,
      shadowOffset: { width: 0, height: -7 },
      shadowOpacity: 0,
      shadowRadius: 18,
      elevation: 2,
    },
    handleArea: {
      minHeight: 44,
      alignItems: "center",
      justifyContent: "center",
    },
    grabber: {
      width: 46,
      height: 5,
      borderRadius: 3,
      backgroundColor: nwcColors.tintB8C6CC,
    },
    heading: {
      marginHorizontal: 24,
      borderLeftWidth: 4,
      borderLeftColor: nwcColors.primary,
      paddingHorizontal: 16,
      paddingBottom: 18,
      gap: 8,
    },
    stepPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      marginBottom: 2,
    },
    stepPosition: {
      color: nwcColors.muted,
      fontSize: 10,
      lineHeight: 16,
      fontFamily: "Poppins_600SemiBold",
      letterSpacing: 1.2,
      textTransform: "uppercase",
    },
    stepLabel: {
      color: nwcColors.foreground,
      fontSize: 10,
      lineHeight: 16,
      fontFamily: "Poppins_700Bold",
    },
    title: {
      color: nwcColors.foreground,
      fontSize: 28,
      lineHeight: 36,
      fontFamily: sectionHeadingFont,
      letterSpacing: -0.8,
    },
    detail: {
      color: nwcColors.muted,
      fontSize: 13,
      lineHeight: 20,
      fontFamily: "Poppins_500Medium",
    },
    body: {
      backgroundColor: nwcColors.surface,
      gap: 24,
      paddingHorizontal: 24,
      paddingTop: 20,
      paddingBottom: 22,
    },
    footer: {
      gap: 9,
      paddingHorizontal: 20,
      paddingTop: 16,
      borderTopWidth: 1,
      borderTopColor: nwcColors.border,
      backgroundColor: nwcColors.surface,
    },
  });
