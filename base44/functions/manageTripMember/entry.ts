import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { syncTripMembership } from '../../shared/membershipSync.ts';
import { migrateMemberReferences, isMemberReferenced } from '../../shared/guestMerge.ts';

// Centralized member management. All actions require the caller to be a trip
// member (verified against Trip.member_user_ids). Role changes are restricted
// to the trip creator only, and no one can ever set their own role or create a
// second admin. Service-role writes keep member_user_ids in sync.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await req.json().catch(() => ({}));
    const action = body?.action;
    const tripId = body?.trip_id;
    if (!tripId) return Response.json({ error: 'trip_id required' }, { status: 400 });

    const sr = base44.asServiceRole;
    const trip = await sr.entities.Trip.get(tripId).catch(() => null);
    if (!trip) return Response.json({ error: 'Trip not found' }, { status: 404 });
    if (!(trip.member_user_ids || []).includes(user.id)) {
      return Response.json({ error: 'Not a member of this trip' }, { status: 403 });
    }
    if (trip.is_demo) return Response.json({ error: 'Demo trips are read-only' }, { status: 403 });
    const isCreator = trip.created_by_id === user.id;
    const myMembership = (await sr.entities.TripMember.filter({ trip_id: tripId, user_id: user.id }))[0];
    const isTripAdmin = myMembership && myMembership.role === 'admin';
    const isCoAdmin = myMembership && myMembership.role === 'co_admin';
    const canManage = isTripAdmin || isCoAdmin;

    if (action === 'add_invited') {
      if (!canManage) return Response.json({ error: 'Only admins can add members' }, { status: 403 });
      const name = String(body?.name || '').trim();
      if (!name) return Response.json({ error: 'name required' }, { status: 400 });
      const created = await sr.entities.TripMember.create({
        trip_id: tripId,
        user_name: name,
        user_email: body.email || null,
        role: 'member',
        status: 'invited',
        member_user_ids: trip.member_user_ids || [],
      });
      return Response.json({ ok: true, member: created });
    }

    if (action === 'add_guest') {
      const name = String(body?.name || '').trim();
      if (!name) return Response.json({ error: 'name required' }, { status: 400 });
      const uid = body?.user_id || ('guest_' + crypto.randomUUID());
      const member_user_ids = [...new Set([...(trip.member_user_ids || []), uid])];
      const created = await sr.entities.TripMember.create({
        trip_id: tripId,
        user_id: uid,
        user_name: name,
        role: 'member',
        status: 'guest',
        member_user_ids,
      });
      await syncTripMembership(sr, tripId);
      return Response.json({ ok: true, member: created });
    }

    if (action === 'set_role') {
      if (!isCreator) return Response.json({ error: 'Only the trip creator can change roles' }, { status: 403 });
      const memberId = body?.member_id;
      const newRole = body?.role;
      if (!memberId || !['co_admin', 'member'].includes(newRole)) {
        return Response.json({ error: 'Invalid role' }, { status: 400 });
      }
      const target = await sr.entities.TripMember.get(memberId).catch(() => null);
      if (!target || target.trip_id !== tripId) return Response.json({ error: 'Member not found' }, { status: 404 });
      if (target.user_id === user.id) return Response.json({ error: 'Cannot change your own role' }, { status: 400 });
      const updated = await sr.entities.TripMember.update(memberId, { role: newRole });
      return Response.json({ ok: true, member: updated });
    }

    if (action === 'remove') {
      if (!canManage) return Response.json({ error: 'Only admins can remove members' }, { status: 403 });
      const memberId = body?.member_id;
      const target = await sr.entities.TripMember.get(memberId).catch(() => null);
      if (!target || target.trip_id !== tripId) return Response.json({ error: 'Member not found' }, { status: 404 });
      if (target.role === 'admin') return Response.json({ error: 'Cannot remove the trip admin' }, { status: 400 });
      if (isCoAdmin && target.role === 'co_admin') return Response.json({ error: 'Co-admins cannot remove other co-admins' }, { status: 403 });
      // Keep the member as a read-only ghost if they still appear on any
      // expense/subgroup, so historical balances keep reconciling. Only
      // hard-delete when nothing references them.
      const referenced = target.user_id && await isMemberReferenced(sr, tripId, target.user_id);
      if (referenced) {
        await sr.entities.TripMember.update(memberId, { status: 'ghost', role: 'member' });
      } else {
        await sr.entities.TripMember.delete(memberId);
      }
      await syncTripMembership(sr, tripId);
      return Response.json({ ok: true, ghosted: !!referenced });
    }

    if (action === 'leave') {
      const memberId = body?.member_id || (myMembership && myMembership.id);
      if (!memberId) return Response.json({ error: 'Not a member' }, { status: 400 });
      const target = await sr.entities.TripMember.get(memberId).catch(() => null);
      if (!target || target.user_id !== user.id) return Response.json({ error: 'Can only leave as yourself' }, { status: 403 });
      const referenced = target.user_id && await isMemberReferenced(sr, tripId, target.user_id);
      if (referenced) {
        await sr.entities.TripMember.update(memberId, { status: 'ghost', role: 'member' });
      } else {
        await sr.entities.TripMember.delete(memberId);
      }
      await syncTripMembership(sr, tripId);
      return Response.json({ ok: true });
    }

    if (action === 'set_name') {
      const memberId = body?.member_id;
      const name = String(body?.name || '').trim();
      if (!memberId || !name) return Response.json({ error: 'member_id and name required' }, { status: 400 });
      const target = await sr.entities.TripMember.get(memberId).catch(() => null);
      if (!target || target.trip_id !== tripId) return Response.json({ error: 'Member not found' }, { status: 404 });
      const isSelf = target.user_id === user.id;
      if (!isSelf && !canManage) return Response.json({ error: 'Not authorized' }, { status: 403 });
      const updated = await sr.entities.TripMember.update(memberId, { user_name: name });
      return Response.json({ ok: true, member: updated });
    }

    if (action === 'merge_duplicate') {
      if (!canManage) return Response.json({ error: 'Only admins can merge members' }, { status: 403 });
      const guestMemberId = body?.guest_member_id;
      const targetMemberId = body?.target_member_id;
      if (!guestMemberId || !targetMemberId) {
        return Response.json({ error: 'guest_member_id and target_member_id required' }, { status: 400 });
      }
      const guest = await sr.entities.TripMember.get(guestMemberId).catch(() => null);
      const target = await sr.entities.TripMember.get(targetMemberId).catch(() => null);
      if (!guest || guest.trip_id !== tripId || guest.status !== 'guest') {
        return Response.json({ error: 'Guest not found' }, { status: 404 });
      }
      if (!target || target.trip_id !== tripId || (target.status && target.status !== 'claimed')) {
        return Response.json({ error: 'Target member not found' }, { status: 404 });
      }
      if (!target.user_id) return Response.json({ error: 'Target has no user account' }, { status: 400 });
      const oldId = guest.user_id;
      const newId = target.user_id;
      if (oldId === newId) return Response.json({ error: 'Already the same member' }, { status: 400 });
      await migrateMemberReferences(sr, tripId, oldId, newId, target.user_name, target.avatar_url || null);
      await sr.entities.TripMember.delete(guestMemberId);
      await syncTripMembership(sr, tripId);
      return Response.json({ ok: true });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}