import { expect, it } from "vitest";
import {
  customInstructions,
  localQuoteRequest,
} from "../src/domain/booking/custom-route";
import { bookingIssues } from "../src/domain/booking/booking-validation";
import { portalSubmissionPayload } from "../src/infrastructure/laravel/laravel-booking-adapter";
const point = (detail: string) => ({ city: "Lusaka", area: "Chunga", detail });
it("keeps ordered addresses and instructions in the custom request sent to the portal", () => {
  const draft = {
    service: "custom" as const,
    requestType: "business",
    pickup: point("A"),
    destination: point("D"),
    stops: [point("B"), { ...point("C"), latitude: -15, longitude: 28 }],
    requestDetail: "Collect at reception",
  };
  const payload = portalSubmissionPayload("custom", draft);
  expect(payload.draft).toEqual(draft);
  expect(payload.form.instructions).toBe(
    "Between pickup and final delivery:\n1. B, Chunga, Lusaka\n2. C, Chunga, Lusaka (-15, 28)\nCollect at reception",
  );
  expect(payload.form.requestType).toBe("business");
});
it("never carries a two-point price over to a longer route", () => {
  const original = {
    service: "local" as const,
    step: "route" as const,
    pickup: point("A"),
    destination: point("B"),
    sender: { name: "Test", phone: "0970000000" },
    vehicle: "scooter" as const,
    quote: {} as never,
  };
  const next = localQuoteRequest(original);
  expect(next.quote).toBeUndefined();
  expect(next.contact).toEqual(original.sender);
  expect(next.requestDetail).toContain("Bike");
  expect(next.service).toBe("custom");
});
it("rejects incomplete stops and oversized instructions before submission", () => {
  for (const stops of [[point("")], [point("B")]]) {
    const errors = bookingIssues("custom", {
      service: "custom",
      requestType: "other",
      pickup: point("A"),
      destination: point("D"),
      stops,
      requestDetail: "x".repeat(4000),
    });
    expect(errors.some((issue) => issue.field === "stops")).toBe(true);
  }
  expect(
    customInstructions({ service: "custom", requestDetail: "Call first" }),
  ).toBe("Call first");
});

it("does not repeat city and area in the instructions", () => {
  const notes = customInstructions({
    service: "custom",
    stops: [point("Market, Chunga, Lusaka")],
  });
  expect(notes).toBe("Between pickup and final delivery:\n1. Market, Chunga, Lusaka");
});
