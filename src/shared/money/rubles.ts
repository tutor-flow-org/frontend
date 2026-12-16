type RubleAmount = { amount: string; currency: "RUB" };

/** RUB: сохраняем десятичную строку, не переводим цену в float. */
export function rubPrice(value: string): RubleAmount | null {
  const amount = value.trim().replace(",", ".");
  if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(amount)) return null;
  const [whole = "0", fraction = ""] = amount.split(".");
  return {
    amount: `${whole.replace(/^0+(?=\d)/, "")}.${fraction.padEnd(2, "0")}`,
    currency: "RUB",
  };
}
