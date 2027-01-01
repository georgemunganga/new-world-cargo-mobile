export function currentOrderPreview<T>(orders: readonly T[]) {
  return {
    single: orders.length === 1 ? orders[0] : undefined,
    rows: orders.length > 1 ? orders.slice(0, 2) : [],
    showAll: orders.length > 2,
  };
}
