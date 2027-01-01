import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { dockLayout } from "../src/shared/ui/navigation/dock-layout";
import {
  floatingNavigationDockHeight,
  getCustomerContentBottomInset,
} from "../src/shared/ui/customer-screen-layout";

it.each([280, 320, 350, 360, 375, 390, 411, 430, 512])(
  "keeps all five dock targets inside %i dp",
  (width) => {
    for (const scale of [1, 1.45, 2]) {
      const layout = dockLayout(width, scale);
      const active =
        width - layout.margin * 2 - 16 - 4 * (layout.gap + layout.diameter);
      expect(active).toBeGreaterThanOrEqual(44);
      expect(layout.diameter).toBeGreaterThanOrEqual(44);
      expect(layout.showIcon || layout.showLabel).toBe(true);
      expect(layout.diameter + 16).toBeLessThanOrEqual(
        floatingNavigationDockHeight,
      );
    }
    expect(getCustomerContentBottomInset(34, true)).toBeGreaterThan(
      floatingNavigationDockHeight + 34,
    );
  },
);

it("connects the Home shortcut and visible Send tab to the booking chooser", () => {
  const home = readFileSync(
    "src/features/home/screens/tabs/index-screen.tsx",
    "utf8",
  );
  const tabs = readFileSync(
    "src/features/home/screens/tabs/_layout-screen.tsx",
    "utf8",
  );
  const dock = readFileSync(
    "src/shared/ui/navigation/floating-capsule-tab-bar.tsx",
    "utf8",
  );
  expect(home).toContain('router.push("/send"');
  expect(tabs).toContain('name="send" options={{ title: "Send" }}');
  expect(dock).toContain('send: { label: "Send"');
  for (const service of ["import", "intercity", "local", "custom"])
    expect(home).toContain('startBooking("' + service + '")');
});
