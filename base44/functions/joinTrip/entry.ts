import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { syncTripMembership } from '../../shared/membershipSync.ts';
import { migrateMemberReferences, normalizeName, relaxedNameMatch } from '../../shared/guestMerge.ts';

// Joins a trip by invite code. The caller can only ever become a regular
// member (role 'member', status 'claimed') — never an admin. If a name-only
// guest on this trip matches the joining user's name (case/whitespace
// insensitive), the guest is automatically folded into the joiner's real
// account with no prompt. Service-role only: TripMember.create is otherwise
// locked down.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await req.json().catch(() => ({}));
    const code = String(body?.code || '').trim().toUpperCase();
    if (!code) return Response.json({ error: 'Code required' }, { status: 400 });

    const sr = base44.asServiceRole;
    const trips = await sr.entities.Trip.filter({ invite_code: code });
    const trip = trips[0];
    if (!trip) return Response.json({ error: 'No trip found with that code.' }, { status: 404 });

    const existing = await sr.entities.TripMember.filter({ trip_id: trip.id, user_id: user.id });
    const alreadyMember =
      existing.length > 0 && (!existing[0].status || existing[0].status === 'claimed');
    if (alreadyMember) return Response.json({ ok: true, trip_id: trip.id, already: true });

    const myName = (user.display_name || user.full_name || '').trim();

    // Auto-merge: if a name-only guest matches the joining user, fold the
    // guest into the real account (migrate all references) with no prompt.
    if (myName) {
      const guests = await sr.entities.TripMember.filter({ trip_id: trip.id, status: 'guest' });
      const guestMatch = guests.find((m) => relaxedNameMatch(m.user_name, myName));
      if (guestMatch) {
        const oldId = guestMatch.user_id;
        const newId = user.id;
        const realName = user.display_name || user.full_name || guestMatch.user_name;
        const member = await sr.entities.TripMember.update(guestMatch.id, {
          user_id: newId,
          user_name: realName,
          user_email: user.email || null,
          avatar_url: user.avatar_url || null,
          status: 'claimed',
        });
        await migrateMemberReferences(sr, trip.id, oldId, newId, realName, user.avatar_url || null);
        return Response.json({ ok: true, trip_id: trip.id, member });
      }
    }

    const baseIds = trip.member_user_ids && trip.member_user_ids.length > 0
      ? trip.member_user_ids
      : await syncTripMembership(sr, trip.id);
    const member_user_ids = [...new Set([...(baseIds || []), user.id])];

    // Claim a matching invited row if one exists; otherwise create a new member.
    const invited = await sr.entities.TripMember.filter({ trip_id: trip.id, status: 'invited' });
    const myEmail = (user.email || '').trim().toLowerCase();
    const matched = invited.find((m) => {
      const e = (m.user_email || '').trim().toLowerCase();
      const n = (m.user_name || '').trim().toLowerCase();
      return (myEmail && e === myEmail) || (myName && n === myName.toLowerCase());
    });

    let member;
    if (matched) {
      member = await sr.entities.TripMember.update(matched.id, {
        status: 'claimed',
        user_id: user.id,
        user_email: user.email,
        avatar_url: user.avatar_url || null,
        member_user_ids,
      });
    } else {
      member = await sr.entities.TripMember.create({
        trip_id: trip.id,
        user_id: user.id,
        user_name: user.display_name || user.full_name || user.email,
        user_email: user.email,
        avatar_url: user.avatar_url || null,
        role: 'member',
        status: 'claimed',
        member_user_ids,
      });
    }

    await syncTripMembership(sr, trip.id);
    return Response.json({ ok: true, trip_id: trip.id, member });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}