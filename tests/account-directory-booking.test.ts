import { recipientFields } from "../src/domain/address-book";
import { describe, expect, it } from "vitest";
import {
  recipientToBookingContact,
  savedPlaceToAddress,
} from "../src/domain/booking/account-directory-booking";

describe("account directory booking transforms", () => {
  it("converts a saved place to the Local Delivery address contract", () => {
    expect(
      savedPlaceToAddress({
        id: "home",
        label: "Home",
        detail: "Roma, Lusaka",
      }),
    ).toEqual({
      label: "Home",
      detail: "Home · Roma, Lusaka",
      area: "Roma",
      city: "Lusaka",
    });
  });

  it("converts a saved recipient to booking contact fields", () => {
    expect(
      recipientToBookingContact({
        id: "john",
        label: "John Banda",
        detail: "Lusaka · 097 220 1448",
      }),
    ).toEqual({ name: "John Banda", phone: "097 220 1448" });
  });
});

it("handles a saved place or recipient missing its detail", () => {
  const place = { id: "x", label: "Office" } as Parameters<
    typeof savedPlaceToAddress
  >[0];
  expect(savedPlaceToAddress(place).city).toBe("");
  expect(recipientToBookingContact(place).phone).toBe("");
});

it("uses phone first from the API, keeping the full address separate", () => {
  const entry = {
    id: "1",
    label: "Test",
    detail: "0971112222 \u00b7 Plot 8 \u00b7 Kitwe",
  };
  expect(recipientToBookingContact(entry).phone).toBe("0971112222");
  expect(recipientFields(entry).address).toBe("Plot 8 \u00b7 Kitwe");
  expect(
    recipientFields({ detail: "0971112222 \u00b7 0971112222" }).address,
  ).toBe("");
  expect(recipientFields({ detail: "Kitwe" }).phone).toBe("");
  expect(
    recipientFields({ ...entry, phone: "+447123456789", address: "London" }),
  ).toEqual({ phone: "+447123456789", address: "London" });
});
