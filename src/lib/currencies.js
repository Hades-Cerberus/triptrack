export const CURRENCIES = [
  { code: "USD", symbol: "$" },
  { code: "EUR", symbol: "€" },
  { code: "GBP", symbol: "£" },
  { code: "INR", symbol: "₹" },
  { code: "JPY", symbol: "¥" },
  { code: "AUD", symbol: "A$" },
  { code: "CAD", symbol: "C$" },
  { code: "THB", symbol: "฿" },
  { code: "MXN", symbol: "$" },
  { code: "BRL", symbol: "R$" },
  { code: "SGD", symbol: "S$" },
  { code: "AED", symbol: "د.إ" },
  { code: "CHF", symbol: "CHF" },
  { code: "ZAR", symbol: "R" },
  { code: "NZD", symbol: "NZ$" },
  { code: "CNY", symbol: "¥" },
  { code: "HKD", symbol: "HK$" },
  { code: "SEK", symbol: "kr" },
  { code: "NOK", symbol: "kr" },
  { code: "PLN", symbol: "zł" },
];

export function getCurrency(code) {
  return CURRENCIES.find((c) => c.code === code) || { code, symbol: code };
}

export function symbolFor(code) {
  return getCurrency(code).symbol || "$";
}