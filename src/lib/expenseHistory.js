import { base44 } from "@/api/base44Client";

function stripBuiltins(o) {
  const { id, created_date, updated_date, created_by_id, ...rest } = o || {};
  return rest;
}

export async function logExpenseEdit(action, prev, next) {
  try {
    const me = await base44.auth.me().catch(() => null);
    await base44.entities.ExpenseEditLog.create({
      expense_id: next?.id || prev?.id || null,
      trip_id: next?.trip_id || prev?.trip_id || null,
      actor_id: me?.id || null,
      actor_name: me?.display_name || me?.full_name || me?.email || "Unknown",
      action,
      previous_snapshot: prev ? stripBuiltins(prev) : null,
      new_snapshot: next ? stripBuiltins(next) : null,
    });
  } catch (e) {
    // Logging is best-effort; never block the user action.
  }
}

export async function fetchExpenseHistory(expenseId) {
  try {
    return await base44.entities.ExpenseEditLog.filter(
      { expense_id: expenseId },
      "-created_date",
      50
    );
  } catch {
    return [];
  }
}