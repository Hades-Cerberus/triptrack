// Unified status color semantics across Settlements, Balances, and Expenses.
// - positive (teal/green): amounts owed TO the current user, "Paid" chips
// - warning (amber/orange): amounts the current user owes, "Pending"/"Partial" chips
// - destructive (red): overdue / error states only
// Balance rows are colored from the logged-in viewer's perspective.

export const STATUS_CHIP = {
  paid: "bg-positive/15 text-positive",
  partial: "bg-warning/15 text-warning",
  pending: "bg-warning/15 text-warning",
};

export const STATUS_LABEL = {
  paid: "Paid",
  partial: "Partial",
  pending: "Pending",
};

// Current user's own balance: positive = I'm owed (green), negative = I owe (amber).
// Other members: positive balance = they're a creditor (I owe them → amber);
// negative balance = they're a debtor (they owe me → green).
export function memberBalanceColor(balance, isCurrentUser) {
  if (Math.abs(balance) < 0.01) return "text-muted-foreground";
  if (isCurrentUser) return balance > 0 ? "text-positive" : "text-warning";
  return balance > 0 ? "text-warning" : "text-positive";
}

// Settlement transaction amount, from the current user's perspective.
export function transactionAmountColor(currentUserId, fromId, toId) {
  if (currentUserId === toId) return "text-positive";
  if (currentUserId === fromId) return "text-warning";
  return "text-foreground";
}