import { useEffect } from "react";
import { View } from "react-native";
import { Text } from "@/src/shared/ui/typography";
import { router, useLocalSearchParams } from "expo-router";
import { ShipmentTrackingScreen } from "@/src/features/tracking/components/shipment-tracking-screen";
import { TrackingSkeleton } from "@/src/shared/ui/skeleton";
import { IconButton, PrimaryButton, Screen } from "@/src/shared/ui/nwc-ui";
import { usePublicTracking } from "@/src/features/tracking/hooks/use-public-tracking";
import { toUiShipment } from "@/src/features/tracking/shipment-ui-mapper";
export default function PublicTrackingResultScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { result, status, isStale, track } = usePublicTracking();
  useEffect(() => {
    if (code) void track(code);
  }, [code, track]);
  if (result?.kind === "found")
    return (
      <ShipmentTrackingScreen
        shipment={toUiShipment(result.shipment)}
        isStale={isStale}
        onRefresh={() => void track(code, true)}
      />
    );
  return (
    <Screen>
      <View style={{ padding: 20, gap: 20 }}>
        <IconButton
          label="Go back"
          icon="arrow-left"
          onPress={() => router.back()}
        />
        {status === "idle" || status === "loading" ? (
          <TrackingSkeleton />
        ) : (
          <>
            <Text>
              {result
                ? result.message
                : "Tracking could not load. Please try again."}
            </Text>
            <PrimaryButton label="Try again" onPress={() => void track(code)} />
          </>
        )}
      </View>
    </Screen>
  );
}
