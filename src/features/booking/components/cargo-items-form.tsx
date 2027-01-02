import { MAX_CARGO_ITEMS } from "@/src/domain/booking/booking-validation";
import { cameraService } from "@/src/infrastructure/device/camera-service";
import { ParcelFields } from "./parcel-fields";
import { useState } from "react";
import type { CargoService } from "@/src/domain/booking/booking-cargo";
import { fileService } from "@/src/infrastructure/device/file-service";
import type {
  BookingCargoAttachment,
  BookingCargoItem,
} from "@/src/domain/cargo";

type Props = {
  service: CargoService;
  items: BookingCargoItem[];
  description?: string;
  photos?: BookingCargoAttachment[];
  supportingDocument?: BookingCargoAttachment;
  onChangeItems: (items: BookingCargoItem[]) => void;
  onChangeDescription: (value: string) => void;
  onChangePhotos: (photos: BookingCargoAttachment[]) => void;
  onChangeSupportingDocument: (
    attachment: BookingCargoAttachment | undefined,
  ) => void;
};

export function CargoItemsForm({
  service,
  items,
  description = "",
  photos = [],
  supportingDocument,
  onChangeItems,
  onChangeDescription,
  onChangePhotos,
  onChangeSupportingDocument,
}: Props) {
  const [attachmentMessage, setAttachmentMessage] = useState("");
  const updateItem = (id: string, patch: Partial<BookingCargoItem>) =>
    onChangeItems(
      items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  const addItem = () => {
    if (items.length >= MAX_CARGO_ITEMS) return;
    let nextId = items.length + 1;
    while (items.some((item) => item.id === `cargo-${nextId}`)) nextId += 1;
    onChangeItems([...items, { id: `cargo-${nextId}`, name: "", quantity: 1 }]);
  };
  const removeItem = (id: string) =>
    onChangeItems(
      items.length === 1
        ? [{ id: items[0].id, name: "", quantity: 1 }]
        : items.filter((item) => item.id !== id),
    );
  const choosePhoto = async (capture = false) => {
    const result = await (capture
      ? cameraService.capturePhoto()
      : fileService.pickImage());
    if (!result.ok) {
      setAttachmentMessage(result.reason === "cancelled" ? "" : result.message);
      return;
    }
    setAttachmentMessage("");
    onChangePhotos([
      ...photos,
      { ...result.value, id: `photo-${Date.now()}`, kind: "photo" },
    ]);
  };
  const chooseDocument = async () => {
    const result = await fileService.pickDocument();
    if (!result.ok) {
      setAttachmentMessage(result.reason === "cancelled" ? "" : result.message);
      return;
    }
    setAttachmentMessage("");
    onChangeSupportingDocument({
      ...result.value,
      id: `supporting-document-${Date.now()}`,
      kind: "supporting_document",
    });
  };
  return (
    <ParcelFields
      intercity={service === "intercity"}
      measurements={service !== "local"}
      {...{
        items,
        description,
        photos,
        supportingDocument,
        updateItem,
        addItem,
        removeItem,
        onChangeDescription,
        choosePhoto,
        chooseDocument,
        attachmentMessage,
      }}
      removePhoto={(id) =>
        onChangePhotos(photos.filter((photo) => photo.id !== id))
      }
      removeDocument={() => onChangeSupportingDocument(undefined)}
    />
  );
}
