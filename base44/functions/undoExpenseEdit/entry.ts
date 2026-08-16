import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await req.json().catch(() => ({}));
    const logId = body?.log_id;
    if (!logId) return Response.json({ error: 'log_id required' }, { status: 400 });
    const log = await base44.entities.ExpenseEditLog.get(logId);
    if (!log) return Response.json({ error: 'Log not found' }, { status: 404 });

    const expenseId = log.expense_id;
    let result;
    if (log.action === 'create') {
      await base44.entities.Expense.delete(expenseId);
      result = { undone: 'deleted', expenseId };
    } else if (log.action === 'delete') {
      const rec = await base44.entities.Expense.create(stripBuiltins(log.previous_snapshot));
      result = { undone: 'restored', record: rec };
    } else if (log.action === 'update' || log.action === 'payment') {
      await base44.entities.Expense.update(expenseId, stripBuiltins(log.previous_snapshot));
      result = { undone: 'reverted', expenseId };
    } else {
      return Response.json({ error: 'Cannot undo this action' }, { status: 400 });
    }

    await base44.entities.ExpenseEditLog.create({
      expense_id: expenseId,
      trip_id: log.trip_id,
      actor_id: user.id,
      actor_name: user.display_name || user.full_name || user.email,
      action: 'undo',
      previous_snapshot: null,
      new_snapshot: { undone_log_id: log.id },
    });
    return Response.json({ ok: true, ...result });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}

function stripBuiltins(o) {
  const { id, created_date, updated_date, created_by_id, ...rest } = o || {};
  return rest;
}