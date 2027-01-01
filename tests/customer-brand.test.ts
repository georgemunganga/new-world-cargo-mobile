import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("uses the same wordmark artwork as Agent and Driver", () => {
  const png = readFileSync("assets/images/new-world-cargo-wordmark.png");
  expect(createHash("sha256").update(png).digest("hex")).toBe(
    "6e9cc731051245a2d567b9ffd6d29359385c4090cca106a83be0416435bd66a6",
  );
  expect(readFileSync("src/shared/ui/nwc-wordmark.tsx", "utf8")).toContain(
    "assets/images/new-world-cargo-wordmark.png",
  );
});

it.each([
  "bootstrap/RootLayout",
  "features/auth/screens/auth/welcome-screen",
  "features/auth/screens/auth/permissions-screen",
  "features/auth/components/auth-shell",
  "features/home/components/customer-home-header",
])("shares the brand component in %s", (file) => {
  const source = readFileSync("src/" + file + ".tsx", "utf8");
  expect(source).toContain("<NwcWordmark ");
  expect(source).not.toContain("new-world-cargo-logo");
});
