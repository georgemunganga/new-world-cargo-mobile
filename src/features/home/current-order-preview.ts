export function currentOrderPreview<T>(data: readonly T[] | undefined, stale = false) {
  const orders = data ?? [];
  return {
    showSendBanner: !stale && data?.length === 0,
    single: orders.length === 1 ? orders[0] : undefined,
    rows: orders.length > 1 ? orders.slice(0, 2) : [],
    showAll: orders.length > 2,
  };
}
