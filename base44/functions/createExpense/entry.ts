import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { getTripIfMember } from '../../shared/membershipSync.ts';
import { buildParticipantNames } from '../../shared/guestMerge.ts';

// Creates an expense on a trip the caller belongs to. paid_by is forced to the
// caller (never trusted from the client), and member_user_ids is injected from
// the trip so the RLS read rule scopes it to members. An edit-log entry is
// written server-side.
const ALLOWED = [
  'subgroup_id', 'amount', 'tax', 'original_amount', 'original_currency',
  'amount_paid', 'amount_pending', 'due_date', 'payment_status', 'description',
  'date', 'receipt_url', 'split_between', 'split_mode', 'shares',
  'exact_amounts', 'payers', 'line_items',
];

function stripBuiltins(o) {
  const { id, created_date, updated_date, created_by_id, ...rest } = o || {};
  return rest;
}

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await req.json().catch(() => ({}));
    const tripId = body?.trip_id;
    if (!tripId) return Response.json({ error: 'trip_id required' }, { status: 400 });

    const sr = base44.asServiceRole;
    const trip = await getTripIfMember(sr, tripId, user.id);
    if (!trip) return Response.json({ error: 'Not a member of this trip' }, { status: 403 });
    if (trip.is_demo) return Response.json({ error: 'Demo trips are read-only' }, { status: 403 });

    const member_user_ids = trip.member_user_ids || [];
    const payload = {
      trip_id: tripId,
      paid_by: user.id,
      paid_by_name: user.display_name || user.full_name || user.email,
      paid_by_avatar_url: user.avatar_url || null,
      member_user_ids,
    };

    // Admins/co-admins can record an expense paid by another trip member or
    // guest. Validate the chosen payer belongs to the trip, then use their
    // name/avatar. Non-admins always record as themselves.
    const myMembership = (await sr.entities.TripMember.filter({ trip_id: tripId, user_id: user.id }))[0];
    const isTripAdmin = myMembership && (myMembership.role === 'admin' || myMembership.role === 'co_admin');
    // Resolve the chosen payer from the live TripMember rows (not the synced
    // member_user_ids, which may lag behind a just-added guest) so recording
    // an expense on behalf of a guest never silently resets to the admin.
    if (isTripAdmin && body.paid_by && body.paid_by !== user.id) {
      const payer = (await sr.entities.TripMember.filter({ trip_id: tripId, user_id: body.paid_by }))[0];
      const payerStatus = payer && (payer.status || 'claimed');
      if (payer && ['claimed', 'guest', 'ghost'].includes(payerStatus)) {
        payload.paid_by = body.paid_by;
        payload.paid_by_name = payer.user_name || body.paid_by_name || payload.paid_by_name;
        payload.paid_by_avatar_url = payer.avatar_url || body.paid_by_avatar_url || null;
      }
    }

    ALLOWED.forEach((k) => { if (body[k] !== undefined) payload[k] = body[k]; });

    payload.participant_names = await buildParticipantNames(sr, tripId, payload);

    const rec = await sr.entities.Expense.create(payload);
    await sr.entities.ExpenseEditLog.create({
      expense_id: rec.id,
      trip_id: tripId,
      actor_id: user.id,
      actor_name: user.display_name || user.full_name || user.email,
      action: 'create',
      previous_snapshot: null,
      new_snapshot: stripBuiltins(rec),
      member_user_ids,
    });
    return Response.json({ ok: true, record: rec });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}