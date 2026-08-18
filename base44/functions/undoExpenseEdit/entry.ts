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

    const sr = base44.asServiceRole;
    // Authorize: platform admin, trip admin/co-admin, or the expense's
    // original payer/creator. (Service-role ops below bypass RLS, so we
    // enforce this explicitly.)
    const expense = await sr.entities.Expense.get(log.expense_id).catch(() => null);
    const myMembership = await sr.entities.TripMember.filter({
      trip_id: log.trip_id,
      user_id: user.id,
    }).then((ms) => ms[0]);
    const isPlatformAdmin = user.role === 'admin';
    const isTripManager =
      myMembership && (myMembership.role === 'admin' || myMembership.role === 'co_admin');
    const isOwner =
      expense && (expense.paid_by === user.id || expense.created_by_id === user.id);
    if (!isPlatformAdmin && !isTripManager && !isOwner) {
      return Response.json({ error: 'Not authorized to undo this action' }, { status: 403 });
    }

    const expenseId = log.expense_id;
    let result;
    if (log.action === 'create') {
      await sr.entities.Expense.delete(expenseId);
      result = { undone: 'deleted', expenseId };
    } else if (log.action === 'delete') {
      // The original expense still exists (soft-deleted). Restore it in place
      // instead of creating a duplicate record.
      const restored = await sr.entities.Expense.update(expenseId, {
        soft_deleted: false,
        deleted_at: null,
      });
      result = { undone: 'restored', record: restored };
    } else if (log.action === 'update' || log.action === 'payment') {
      await sr.entities.Expense.update(expenseId, stripBuiltins(log.previous_snapshot));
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
      member_user_ids: log.member_user_ids || [],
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