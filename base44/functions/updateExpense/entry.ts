import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { authorizeExpenseAction, stripBuiltins, getDemoGuardError } from '../../shared/expenseAuth.ts';
import { buildParticipantNames } from '../../shared/guestMerge.ts';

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

    const demoErr = await getDemoGuardError(sr, expense.trip_id);
    if (demoErr) return demoErr;

    // Whitelist editable fields — never accept trip_id, id, created_by_id,
    // soft_deleted, deleted_at, or member_user_ids from the client.
    const ALLOWED = [
      'amount', 'tax', 'original_amount', 'original_currency', 'amount_paid',
      'amount_pending', 'due_date', 'payment_status', 'description', 'paid_by',
      'paid_by_name', 'paid_by_avatar_url', 'date', 'receipt_url',
      'split_between', 'split_mode', 'shares', 'exact_amounts', 'payers',
      'line_items', 'needs_review',
    ];
    const clean = {};
    ALLOWED.forEach((k) => { if (payload[k] !== undefined) clean[k] = payload[k]; });

    // If paid_by is being changed to someone other than the caller, the
    // caller must be an admin/co-admin and the target must be a current trip
    // member (claimed/guest/ghost). Resolves the payer from live rows so a
    // just-added guest is accepted even before membership sync propagates.
    if (clean.paid_by !== undefined && clean.paid_by !== expense.paid_by && clean.paid_by !== user.id) {
      const myMembership = (await sr.entities.TripMember.filter({ trip_id: expense.trip_id, user_id: user.id }))[0];
      const isManager = !!(myMembership && (myMembership.role === 'admin' || myMembership.role === 'co_admin'));
      if (!isManager) return Response.json({ error: 'Only admins can set another payer' }, { status: 403 });
      const payer = (await sr.entities.TripMember.filter({ trip_id: expense.trip_id, user_id: clean.paid_by }))[0];
      const payerStatus = payer && (payer.status || 'claimed');
      if (!payer || !['claimed', 'guest', 'ghost'].includes(payerStatus)) {
        return Response.json({ error: 'Payer is not a trip member' }, { status: 400 });
      }
      clean.paid_by_name = payer.user_name || clean.paid_by_name || expense.paid_by_name;
      clean.paid_by_avatar_url = payer.avatar_url || clean.paid_by_avatar_url || null;
    }

    clean.participant_names = await buildParticipantNames(sr, expense.trip_id, { ...expense, ...clean });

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