import { View } from "react-native";
import { Text } from "@/src/shared/ui/typography";
import type { CustomerShipment } from "@/src/domain/shipment";
import { AppIcon } from "@/src/shared/ui/app-icon";
import { useNwcColors } from "@/src/shared/ui/use-nwc-colors";
import { VehicleArt } from "./vehicle-art";

const steps = [
  ["check", "Requested"],
  ["bike-fast", "Assigned"],
  ["package-variant-closed", "Collected"],
  ["truck-outline", "On the way"],
  ["flag-checkered", "Delivered"],
] as const;
export function DeliveryProgress({
  index,
  cancelled = false,
  intercity = false,
}: {
  index: number;
  cancelled?: boolean;
  intercity?: boolean;
}) {
  const colors = useNwcColors();
  return (
    <View
      accessible
      accessibilityLabel={
        cancelled
          ? "Delivery cancelled before pickup"
          : "Delivery progress, " + (index + 1) + " of 5, " + steps[index][1]
      }
      style={{
        flexDirection: "row",
        alignSelf: "center",
        width: intercity ? "100%" : "90%",
        maxWidth: 320,
        paddingVertical: 3,
      }}
    >
      <View
        style={{
          position: "absolute",
          left: "10%",
          right: "10%",
          top: 19,
          height: 3,
          backgroundColor: colors.border,
        }}
      >
        <View
          style={{
            height: 3,
            width: (index * 25 + "%") as `${number}%`,
            backgroundColor: colors.primary,
          }}
        />
      </View>
      {steps.map(([name], i) => (
        <View key={name} style={{ flex: 1, alignItems: "center", gap: 5 }}>
          <View
            style={{
              width: "100%",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 17,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: cancelled
                  ? colors.surfaceRaised
                  : i === index
                    ? colors.primary
                    : i < index
                      ? colors.brandNavy
                      : colors.surfaceRaised,
              }}
            >
              <AppIcon
                name={
                  i < index
                    ? "check"
                    : intercity && i === 1
                      ? "account-outline"
                      : name
                }
                size={19}
                color={
                  cancelled
                    ? colors.muted
                    : i === index
                      ? colors.brandNavy
                      : i < index
                        ? colors.white
                        : colors.muted
                }
              />
            </View>
          </View>
          {intercity && (
            <Text
              style={{
                fontSize: 10,
                textAlign: "center",
                fontFamily:
                  i === index ? "Poppins_700Bold" : "Poppins_500Medium",
                color: i === index ? colors.foreground : colors.muted,
              }}
            >
              {["Order", "Assigned", "Pickup", "Transit", "Delivered"][i]}
            </Text>
          )}
        </View>
      ))}
    </View>
  );
}

export function DeliverySummary({
  details,
}: {
  details: NonNullable<CustomerShipment["deliveryDetails"]>;
}) {
  const colors = useNwcColors();
  const v = details.vehicle;
  const vehicle =
    v === "scooter" || v === "small_van" || v === "cargo_van" ? v : undefined;
  const price =
    details.quoteMinor &&
    details.quoteMinor > 0 &&
    /^[A-Z]{3}$/.test(details.currency ?? "")
      ? (details.currency === "ZMW" ? "K" : details.currency + " ") +
        (details.quoteMinor / 100).toFixed(2).replace(/\.00$/, "")
      : undefined;
  if (!vehicle && !price) return null;
  return (
    <View
      style={{
        backgroundColor: colors.surfaceRaised,
        borderRadius: 20,
        paddingHorizontal: 14,
        paddingVertical: 12,
        flexDirection: "row",
        gap: 10,
        alignItems: "center",
      }}
    >
      {vehicle && <VehicleArt small vehicle={vehicle} />}
      <View style={{ flex: 1 }}>
        <Text
          style={{
            color: colors.foreground,
            fontFamily: "Poppins_600SemiBold",
          }}
        >
          {vehicle
            ? {
                scooter: "Motorbike",
                small_van: "Small van",
                cargo_van: "Cargo van",
              }[vehicle]
            : "Local delivery"}
        </Text>
        {price && (
          <Text style={{ color: colors.muted, fontSize: 13 }}>
            Delivery quote
          </Text>
        )}
      </View>
      {price && (
        <Text
          style={{
            color: colors.foreground,
            fontFamily: "Poppins_600SemiBold",
            fontSize: 17,
          }}
        >
          {price}
        </Text>
      )}
    </View>
  );
}
