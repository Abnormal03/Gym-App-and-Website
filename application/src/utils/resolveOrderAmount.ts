type AmountSource = number | string | null | undefined;

const toAmount = (value: AmountSource) => {
  if (value === null || value === undefined || value === "") return null;
  const amount = Number(value);
  return Number.isFinite(amount) && amount >= 0 ? amount : null;
};

export function resolveOrderAmount({
  paymentAmount,
  orderTotal,
  itemAmounts,
}: {
  paymentAmount?: AmountSource;
  orderTotal?: AmountSource;
  itemAmounts?: AmountSource[];
}) {
  const payment = toAmount(paymentAmount);
  const order = toAmount(orderTotal);
  const items = itemAmounts?.map(toAmount).filter((value): value is number => value !== null) ?? [];
  const itemTotal = items.length ? Number(items.reduce((sum, amount) => sum + amount, 0).toFixed(2)) : null;

  const candidates = [payment, order, itemTotal].filter((value): value is number => value !== null);
  const differs = candidates.some((value) => Math.abs(value - candidates[0]) >= 0.01);

  // Prefer a positive recorded payment for paid/refund records. When payment
  // history is missing or zero, use the persisted order total, then its items.
  const value = payment !== null && payment > 0
    ? payment
    : order !== null && order > 0
      ? order
      : itemTotal ?? order ?? payment ?? 0;

  return { value, differs };
}
