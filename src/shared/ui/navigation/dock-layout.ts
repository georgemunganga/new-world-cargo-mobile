// Reserve the dock padding, borders and three inactive touch targets first.
export function dockLayout(width: number, fontScale: number) {
  const margin = width < 360 ? 8 : 16;
  const gap = width < 390 ? 4 : 7;
  const available = width - 2 * margin - 16 - 3 * gap;
  const diameter = Math.max(
    44,
    Math.min(58, Math.floor((available - 128) / 3)),
  );
  const activeWidth = available - 3 * diameter;
  const showLabel = activeWidth >= 76 && fontScale < 2;
  return {
    margin,
    gap,
    diameter,
    showLabel,
    showIcon: !showLabel || activeWidth >= 115 * fontScale,
  };
}
