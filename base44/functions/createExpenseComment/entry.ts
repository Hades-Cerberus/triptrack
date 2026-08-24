import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { getTripIfMember } from '../../shared/membershipSync.ts';

// Creates a comment on an expense in a trip the caller belongs to. user_id /
// user_name / avatar_url are forced to the caller's identity, and
// member_user_ids is injected from the trip for read scoping.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await req.json().catch(() => ({}));
    const tripId = body?.trip_id;
    const expenseId = body?.expense_id;
    const text = String(body?.text || '').trim();
    if (!tripId || !expenseId || !text) return Response.json({ error: 'trip_id, expense_id, text required' }, { status: 400 });

    const sr = base44.asServiceRole;
    const trip = await getTripIfMember(sr, tripId, user.id);
    if (!trip) return Response.json({ error: 'Not a member of this trip' }, { status: 403 });
    if (trip.is_demo) return Response.json({ error: 'Demo trips are read-only' }, { status: 403 });

    const rec = await sr.entities.ExpenseComment.create({
      expense_id: expenseId,
      trip_id: tripId,
      user_id: user.id,
      user_name: user.display_name || user.full_name || user.email,
      avatar_url: user.avatar_url || null,
      text,
      member_user_ids: trip.member_user_ids || [],
    });
    return Response.json({ ok: true, record: rec });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}