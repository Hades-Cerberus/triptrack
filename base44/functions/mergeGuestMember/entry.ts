import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { migrateMemberReferences, normalizeName } from '../../shared/guestMerge.ts';

// Merges a name-only guest into the joining user's real account: converts the
// guest TripMember row into a claimed member and rewrites every expense /
// subgroup / edit-log reference from the guest's synthetic user_id to the real
// user's id, preserving all balances and history. Service-role only.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await req.json().catch(() => ({}));
    const tripId = body?.trip_id;
    const guestMemberId = body?.guest_member_id;
    if (!tripId || !guestMemberId) {
      return Response.json({ error: 'trip_id and guest_member_id required' }, { status: 400 });
    }

    const sr = base44.asServiceRole;
    const trip = await sr.entities.Trip.get(tripId).catch(() => null);
    if (!trip) return Response.json({ error: 'Trip not found' }, { status: 404 });

    const existing = await sr.entities.TripMember.filter({ trip_id: tripId, user_id: user.id });
    const alreadyMember =
      existing.length > 0 && (!existing[0].status || existing[0].status === 'claimed');
    if (alreadyMember) return Response.json({ ok: true, trip_id: tripId, already: true });

    const guest = await sr.entities.TripMember.get(guestMemberId).catch(() => null);
    if (!guest || guest.trip_id !== tripId || guest.status !== 'guest') {
      return Response.json({ error: 'Guest not found' }, { status: 404 });
    }

    // Sanity: the joining user's name must match the guest's name.
    const myName = (user.display_name || user.full_name || '').trim();
    if (!myName || normalizeName(guest.user_name) !== normalizeName(myName)) {
      return Response.json({ error: 'Name does not match the guest' }, { status: 400 });
    }

    const oldId = guest.user_id;
    const newId = user.id;
    const realName = user.display_name || user.full_name || guest.user_name;

    // 1) Convert the guest row into a claimed member.
    const member = await sr.entities.TripMember.update(guestMemberId, {
      user_id: newId,
      user_name: realName,
      user_email: user.email || null,
      avatar_url: user.avatar_url || null,
      status: 'claimed',
    });

    // 2) Migrate all expense / subgroup / edit-log references.
    await migrateMemberReferences(sr, tripId, oldId, newId, realName, user.avatar_url || null);

    return Response.json({ ok: true, trip_id: tripId, member });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}