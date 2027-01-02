import type { Address } from "@/src/domain/cargo";
import type { LocalCity } from "@/src/domain/navigation/local-city";
export type LocalLocationPickerProps = {
  city: LocalCity;
  restrictToCity?: boolean;
  startAtCurrentLocation?: boolean;
  initial?: Address;
  otherStop?:Address;
  localDraft?:import("@/src/domain/cargo").LocalDeliveryDraft;
  addressBook?:boolean;
  target: "pickup" | "destination";
  onClose: () => void;
  onConfirm: (address: Address) => void;
};
export function LocalLocationPicker(_props: LocalLocationPickerProps) {
  return null;
}
