import { expect, it } from "vitest";
import { savedPayer } from "../src/domain/saved-payer";
const saved = {
  id: "1",
  method: "mobile" as const,
  label: "Mobile money",
  detail: "MTN · masked",
  phone: "+260970000000",
  provider: "Airtel",
};
it("replaces the previous payer when switching to a masked legacy record", () => {
  let payer = savedPayer(saved);
  expect(payer).toEqual({ phone: saved.phone, provider: "Airtel" });
  payer = savedPayer({
    ...saved,
    id: "2",
    phone: undefined,
    detail: saved.phone,
  });
  expect(payer.phone).toBe("");
});
it("requires valid structured fields and clears removed methods", () => {
  for (const method of [
    undefined,
    { ...saved, phone: "***123" },
    { ...saved, provider: undefined },
    { ...saved, provider: "unknown" },
  ]) {
    expect(savedPayer(method).phone).toBe("");
  }
});
it("prefills each supported provider without guessing from display text", () => {
  for (const provider of ["MTN", "Zamtel", "Airtel"])
    expect(savedPayer({ ...saved, provider })).toEqual({
      phone: saved.phone,
      provider,
    });
});
