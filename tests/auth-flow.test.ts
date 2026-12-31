import { describe, expect, it } from "vitest";
import {
  firstName,
  accountMobile,
  validSupplierPhone,
  isValidAuthIdentifier,
  normaliseAuthIdentifier,
  isValidFrontendOtp,
  isValidInternationalMobile,
  isValidMobileMoneyPhone,
  isValidPhoneInput,
  normaliseZambianPhone,
} from "../src/domain/auth/auth-flow";

describe("Newworld Cargo frontend authentication", () => {
  it("accepts the email used by staging recovery and retains phone login", () => {
    expect(isValidAuthIdentifier("qa@example.test")).toBe(true);
    expect(normaliseAuthIdentifier(" QA@example.test ")).toBe(
      "qa@example.test",
    );
    for (const input of [
      "0971234567",
      " 0971234567 ",
      "0971 234 567",
      "+260971234567",
      "00260971234567",
      "+8612312345678",
      "12345678901+qa@example.co.zm",
      "1234567890@example.com",
    ])
      expect(isValidAuthIdentifier(input)).toBe(true);
    for (const input of [
      "",
      "   ",
      "123456789",
      "12345678901",
      "0000000000",
      "+260000000000",
      "097+1234567",
      "a0971234567",
      "123@",
      "a..b@example.com",
      "a@b",
      "a@b..com",
      "a@-b.com",
      "a@@example.com",
    ])
      expect(isValidAuthIdentifier(input)).toBe(false);
    expect(isValidPhoneInput("abc0971234567")).toBe(false);
    expect(isValidAuthIdentifier("qa@")).toBe(false);
  });

  it("requires canonical country-code numbers for registration, with distinct mobile money rules", () => {
    expect(isValidInternationalMobile("+260971234567")).toBe(true);
    expect(isValidInternationalMobile("+8612312345678")).toBe(true);
    expect(isValidMobileMoneyPhone("+260671234567")).toBe(false);
    expect(isValidMobileMoneyPhone("+8612312345678")).toBe(false);
    expect(isValidMobileMoneyPhone("+260971234567")).toBe(true);
    for (const phone of [
      "260971234567",
      "0971234567",
      "+26097123456",
      "+2609712345678",
      "+260 971234567",
      "+000971234567",
      "+26097123456a",
    ]) {
      expect(isValidInternationalMobile(phone)).toBe(false);
    }
  });
  it("normalises standard Zambian mobile number formats", () => {
    expect(normaliseZambianPhone("0971 234 567")).toBe("+260971234567");
    expect(normaliseZambianPhone("260971234567")).toBe("+260971234567");
    expect(normaliseAuthIdentifier(" +260 (971) 234-567 ")).toBe("+260971234567");
    expect(normaliseAuthIdentifier("00260971234567")).toBe("+260971234567");
    expect(() => normaliseAuthIdentifier("0000000000")).toThrow();
  });

  it("accepts an eleven-digit local mobile entry after normalisation", () => {
    expect(isValidPhoneInput("0971 234 567")).toBe(true);
    expect(isValidPhoneInput("97123")).toBe(false);
    expect(isValidPhoneInput("971234567")).toBe(false);
    expect(accountMobile("0971234567")).toBe("+260971234567");
    expect(accountMobile("+260971234567")).toBe("+260971234567");
    expect(validSupplierPhone("+86 12345678901")).toBe(true);
    expect(validSupplierPhone("abc1234567890")).toBe(false);
  });

  it("accepts real six-digit verification codes from the backend", () => {
    expect(isValidFrontendOtp("123456")).toBe(true);
    expect(isValidFrontendOtp("123455")).toBe(true);
    expect(isValidFrontendOtp("12345")).toBe(false);
    expect(isValidFrontendOtp("ABC123")).toBe(false);
  });

  it("uses a safe first name for the authenticated Home greeting", () => {
    expect(firstName("Chanda Mwila")).toBe("Chanda");
    expect(firstName(" ")).toBe("there");
  });
});
