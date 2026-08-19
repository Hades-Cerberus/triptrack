import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { syncTripMembership } from '../../shared/membershipSync.ts';

// Joins a trip by invite code. The caller can only ever become a regular
// member (role 'member', status 'claimed') — never an admin — even if they
// claim a pre-added invited row. Service-role only: TripMember.create is
// otherwise locked down.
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

    const skipGuestMatch = !!body?.skip_guest_match;
    const existing = await sr.entities.TripMember.filter({ trip_id: trip.id, user_id: user.id });
    const alreadyMember =
      existing.length > 0 && (!existing[0].status || existing[0].status === 'claimed');
    if (alreadyMember) return Response.json({ ok: true, trip_id: trip.id, already: true });

    const myName = (user.display_name || user.full_name || '').trim().toLowerCase();

    // If a name-only guest on this trip matches the joining user, surface a
    // merge candidate instead of auto-joining — the frontend asks the user to
    // confirm so two different people with the same name aren't wrongly merged.
    if (!skipGuestMatch && myName) {
      const guests = await sr.entities.TripMember.filter({ trip_id: trip.id, status: 'guest' });
      const guestMatch = guests.find((m) => (m.user_name || '').trim().toLowerCase() === myName);
      if (guestMatch) {
        return Response.json({
          merge_candidate: true,
          trip_id: trip.id,
          guest_member_id: guestMatch.id,
          guest_user_id: guestMatch.user_id,
          guest_name: guestMatch.user_name,
        });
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
      return (myEmail && e === myEmail) || (myName && n === myName);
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