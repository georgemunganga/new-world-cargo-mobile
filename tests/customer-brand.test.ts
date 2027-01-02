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
  "shared/ui/screen-loader",
  "features/auth/screens/auth/welcome-screen",
  "features/auth/screens/auth/permissions-screen",
  "features/auth/components/auth-shell",
  "features/home/components/customer-home-header",
])("shares the brand component in %s", (file) => {
  const source = readFileSync("src/" + file + ".tsx", "utf8");
  expect(source).toMatch(/<NwcWordmark\s/);
  expect(source).not.toContain("new-world-cargo-logo");
});

it("bounds each wordmark instead of inheriting the PNG height on Android", () => {
  for (const [file, styleName] of [
    ["features/auth/screens/auth/welcome-screen", "logo"],
    ["features/auth/screens/auth/permissions-screen", "logo"],
    ["features/auth/components/auth-shell", "logo"],
    ["features/home/components/customer-home-header", "wordmark"],
  ]) {
    const source = readFileSync("src/" + file + ".tsx", "utf8");
    const style =
      source.match(new RegExp(styleName + ":\\s*\\{([^}]+)\\}"))?.[1] ?? "";
    expect(style, file).toContain("width:");
    expect(style, file).toContain("height:");
    expect(style, file).toContain("tintColor:");
  }
});

it("keeps Customer action buttons rounded and single-line fields consistent", () => {
  const ui = readFileSync("src/shared/ui/nwc-ui.tsx", "utf8");
  const fields = readFileSync("src/features/forms/mobile-input.tsx", "utf8");
  expect(fields).toMatch(/frame:\s*\{[^}]*borderRadius: buttonRadius/);
  expect(fields).toContain("props.multiline && mobileInputStyles.multilineFrame");
  for (const key of ["primaryButton", "secondaryButton", "iconButton"]) {
    const style = ui.match(new RegExp(key + ":\\s*\\{([^}]+)\\}"))?.[1];
    expect(style).toContain("borderRadius: buttonRadius");
  }
  expect(readFileSync("src/shared/ui/touch-target.ts", "utf8")).toMatch(
    /buttonRadius = 999/,
  );
});

it.each([
  "components/auth-shell",
  "screens/auth/welcome-screen",
  "screens/auth/permissions-screen",
])("keeps the wordmark directly on the page in %s", (component) => {
  const source = readFileSync(
    "src/features/auth/" + component + ".tsx",
    "utf8",
  );
  expect(source).toContain("tintColor: nwcColors.primary");
  expect(source).not.toContain("backgroundColor: nwcColors.brandNavy");
});

it.each(["phone", "register", "forgot-password"])(
  "opens %s without covering actions with the keyboard",
  (route) => {
    const source = readFileSync(
      "src/features/auth/screens/auth/" + route + "-screen.tsx",
      "utf8",
    );
    expect(source).not.toMatch(/\bautoFocus\b/);
  },
);

it("keeps Google visible but disabled until real sign-in is connected", () => {
  const source = readFileSync("src/features/auth/screens/auth/phone-screen.tsx", "utf8");
  const button = source.match(/<TouchableOpacity[^>]*accessibilityLabel="Sign in with Google"[^>]*>/)?.[0];
  expect(button).toMatch(/\sdisabled\s/);
  expect(button).not.toContain("onPress");
  expect(source).toContain("Unavailable in this build");
  expect(source).toContain('label="Track a shipment"');
});

it("uses a bounded yellow wordmark during restoration without a fixed splash delay", () => {
  const root = readFileSync("src/bootstrap/RootLayout.tsx", "utf8");
  expect(root).toMatch(/if \(isRestoring\) return <ScreenLoader branded/);
  expect(root).not.toContain("setShowSplash");
  const loader = readFileSync("src/shared/ui/screen-loader.tsx", "utf8");
  expect(loader).toMatch(/<NwcWordmark\s+style=\{\{\s*width: \d+, height: \d+, tintColor: colors.primary/);
});
