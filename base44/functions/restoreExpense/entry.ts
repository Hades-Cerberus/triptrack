import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { authorizeExpenseAction, stripBuiltins } from '../../shared/expenseAuth.ts';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const expenseId = body?.expense_id;
    if (!expenseId) return Response.json({ error: 'expense_id required' }, { status: 400 });

    const auth = await authorizeExpenseAction(base44, expenseId);
    if (auth.error) return auth.error;
    const { user, sr, expense } = auth;

    // Restore a soft-deleted expense back to active.
    const restored = await sr.entities.Expense.update(expenseId, {
      soft_deleted: false,
      deleted_at: null,
    });
    await sr.entities.ExpenseEditLog.create({
      expense_id: expenseId,
      trip_id: expense.trip_id,
      actor_id: user.id,
      actor_name: user.display_name || user.full_name || user.email,
      action: 'undo',
      previous_snapshot: stripBuiltins(expense),
      new_snapshot: stripBuiltins(restored),
      member_user_ids: expense.member_user_ids || [],
    });
    return Response.json({ ok: true, record: restored });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}