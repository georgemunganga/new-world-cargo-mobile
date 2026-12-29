import type { AddressBookKind } from "@/src/domain/address-book";

export type DirectoryEditorPresentation = "location-drawer" | "modal";

export function getDirectoryEditorPresentation(kind: AddressBookKind): DirectoryEditorPresentation {
  return kind === "places" ? "location-drawer" : "modal";
}
