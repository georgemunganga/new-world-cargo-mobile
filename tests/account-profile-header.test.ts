import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { profileInitials } from "../src/features/account/profile-initials";

describe("Account profile header", () => {
  it.each([
    ["  Ada  M.  Banda ", "AB"],
    ["chanda", "C"],
    ["", ""],
    ["  ", ""],
    ["?lo?se Ng", "?N"],
  ])("shows a fallback for %s", (input, expected) => {
    expect(profileInitials(input)).toBe(expected);
  });

  it("provides one edit action and no settings banner", () => {
    const source = readFileSync(
      "src/features/account/components/account-settings-screen.tsx",
      "utf8",
    );
    expect(source.match(/"\/account\/profile"/g)).toHaveLength(1);
    expect(source).toContain("<ProfileAvatar");
    expect(source).not.toContain("nwcColors.brandNavy");
    expect(source).toContain("profile.id === customer?.id");
  });
});
