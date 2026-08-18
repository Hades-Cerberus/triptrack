import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { authorizeExpenseAction, stripBuiltins } from '../../shared/expenseAuth.ts';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const { expense_id, payload } = body || {};
    if (!expense_id) return Response.json({ error: 'expense_id required' }, { status: 400 });
    if (!payload || typeof payload !== 'object') return Response.json({ error: 'payload required' }, { status: 400 });

    const auth = await authorizeExpenseAction(base44, expense_id);
    if (auth.error) return auth.error;
    const { user, sr, expense } = auth;

    // Whitelist editable fields — never accept trip_id, id, created_by_id,
    // soft_deleted, deleted_at, or member_user_ids from the client.
    const ALLOWED = [
      'amount', 'tax', 'original_amount', 'original_currency', 'amount_paid',
      'amount_pending', 'due_date', 'payment_status', 'description', 'paid_by',
      'paid_by_name', 'paid_by_avatar_url', 'date', 'receipt_url',
      'split_between', 'split_mode', 'shares', 'exact_amounts', 'payers',
      'line_items',
    ];
    const clean = {};
    ALLOWED.forEach((k) => { if (payload[k] !== undefined) clean[k] = payload[k]; });

    const updated = await sr.entities.Expense.update(expense_id, clean);
    await sr.entities.ExpenseEditLog.create({
      expense_id,
      trip_id: expense.trip_id,
      actor_id: user.id,
      actor_name: user.display_name || user.full_name || user.email,
      action: 'update',
      previous_snapshot: stripBuiltins(expense),
      new_snapshot: stripBuiltins(updated),
      member_user_ids: expense.member_user_ids || [],
    });
    return Response.json({ ok: true, record: updated });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}