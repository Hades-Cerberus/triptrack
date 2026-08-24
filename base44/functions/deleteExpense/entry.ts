import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { authorizeExpenseAction, stripBuiltins, getDemoGuardError } from '../../shared/expenseAuth.ts';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const expenseId = body?.expense_id;
    if (!expenseId) return Response.json({ error: 'expense_id required' }, { status: 400 });

    const auth = await authorizeExpenseAction(base44, expenseId);
    if (auth.error) return auth.error;
    const { user, sr, expense } = auth;

    const demoErr = await getDemoGuardError(sr, expense.trip_id);
    if (demoErr) return demoErr;

    const permanent = Boolean(body?.permanent);

    if (permanent) {
      // Hard-delete: remove the record entirely (cannot be restored).
      await sr.entities.Expense.delete(expenseId);
      await sr.entities.ExpenseEditLog.create({
        expense_id: expenseId,
        trip_id: expense.trip_id,
        actor_id: user.id,
        actor_name: user.display_name || user.full_name || user.email,
        action: 'delete',
        previous_snapshot: stripBuiltins(expense),
        new_snapshot: null,
        member_user_ids: expense.member_user_ids || [],
      });
      return Response.json({ ok: true, expenseId, permanent: true });
    }

    // Soft-delete so the expense can be restored from Trash.
    await sr.entities.Expense.update(expenseId, {
      soft_deleted: true,
      deleted_at: new Date().toISOString(),
    });
    await sr.entities.ExpenseEditLog.create({
      expense_id: expenseId,
      trip_id: expense.trip_id,
      actor_id: user.id,
      actor_name: user.display_name || user.full_name || user.email,
      action: 'delete',
      previous_snapshot: stripBuiltins(expense),
      new_snapshot: null,
      member_user_ids: expense.member_user_ids || [],
    });
    return Response.json({ ok: true, expenseId });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}