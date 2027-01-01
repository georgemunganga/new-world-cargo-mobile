import { it, expect } from "vitest";
import { currentOrderPreview } from "../src/features/home/current-order-preview";
it.each([0, 1, 2, 3, 10])("limits Home for %i open orders", (count) => {
  const items = Array.from({ length: count }, (_, i) => String(i));
  const preview = currentOrderPreview(items);
  expect(preview.showSendBanner).toBe(count === 0);
  expect(preview.single).toBe(count === 1 ? "0" : undefined);
  expect(preview.rows).toEqual(count >= 2 ? ["0", "1"] : []);
  expect(preview.showAll).toBe(count > 2);
});

it("hides Send cargo when open orders are unknown or stale", () => {
  expect(currentOrderPreview(undefined).showSendBanner).toBe(false);
  expect(currentOrderPreview([], true).showSendBanner).toBe(false);
});
