import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { getTripIfMember } from '../../shared/membershipSync.ts';

// Creates a subgroup on a trip the caller belongs to. member_user_ids is
// injected from the trip so the RLS read rule scopes it to members.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await req.json().catch(() => ({}));
    const tripId = body?.trip_id;
    const name = String(body?.name || '').trim();
    if (!tripId || !name) return Response.json({ error: 'trip_id and name required' }, { status: 400 });

    const sr = base44.asServiceRole;
    const trip = await getTripIfMember(sr, tripId, user.id);
    if (!trip) return Response.json({ error: 'Not a member of this trip' }, { status: 403 });
    if (trip.is_demo) return Response.json({ error: 'Demo trips are read-only' }, { status: 403 });

    const sg = await sr.entities.Subgroup.create({
      name,
      trip_id: tripId,
      color: body.color || 'orange',
      icon: body.icon || 'Tag',
      member_ids: Array.isArray(body.member_ids) ? body.member_ids : [],
      member_user_ids: trip.member_user_ids || [],
    });
    return Response.json({ ok: true, record: sg });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}