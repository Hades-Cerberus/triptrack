import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { syncTripMembership } from '../../shared/membershipSync.ts';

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
    const myName = (user.display_name || user.full_name || '').trim().toLowerCase();
    if (!myName || (guest.user_name || '').trim().toLowerCase() !== myName) {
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

    // 2) Migrate expense references from the synthetic guest id to the real id.
    const expenses = await sr.entities.Expense.filter({ trip_id: tripId });
    const toUpdate = [];
    for (const e of expenses) {
      const next = {};
      let changed = false;
      if (e.paid_by === oldId) {
        next.paid_by = newId;
        next.paid_by_name = realName;
        next.paid_by_avatar_url = user.avatar_url || null;
        changed = true;
      }
      if (Array.isArray(e.split_between) && e.split_between.includes(oldId)) {
        next.split_between = e.split_between.map((id) => (id === oldId ? newId : id));
        changed = true;
      }
      if (e.shares && oldId in e.shares) {
        next.shares = migrateKeys(e.shares, oldId, newId);
        changed = true;
      }
      if (e.exact_amounts && oldId in e.exact_amounts) {
        next.exact_amounts = migrateKeys(e.exact_amounts, oldId, newId);
        changed = true;
      }
      if (e.payers && oldId in e.payers) {
        next.payers = migrateKeys(e.payers, oldId, newId);
        changed = true;
      }
      if (Array.isArray(e.line_items)) {
        let liChanged = false;
        const lineItems = e.line_items.map((li) => {
          if (Array.isArray(li.assigned_to) && li.assigned_to.includes(oldId)) {
            liChanged = true;
            return { ...li, assigned_to: li.assigned_to.map((id) => (id === oldId ? newId : id)) };
          }
          return li;
        });
        if (liChanged) { next.line_items = lineItems; changed = true; }
      }
      if (changed) toUpdate.push({ id: e.id, ...next });
    }
    if (toUpdate.length > 0) await sr.entities.Expense.bulkUpdate(toUpdate);

    // 3) Migrate subgroup member_ids.
    const subgroups = await sr.entities.Subgroup.filter({ trip_id: tripId });
    const sgUpdate = [];
    for (const s of subgroups) {
      if (Array.isArray(s.member_ids) && s.member_ids.includes(oldId)) {
        sgUpdate.push({ id: s.id, member_ids: s.member_ids.map((id) => (id === oldId ? newId : id)) });
      }
    }
    if (sgUpdate.length > 0) await sr.entities.Subgroup.bulkUpdate(sgUpdate);

    // 4) Best-effort: rewrite the guest id inside edit-log snapshots.
    const logs = await sr.entities.ExpenseEditLog.filter({ trip_id: tripId });
    const logUpdate = [];
    for (const l of logs) {
      const psHas = l.previous_snapshot && JSON.stringify(l.previous_snapshot).includes(oldId);
      const nsHas = l.new_snapshot && JSON.stringify(l.new_snapshot).includes(oldId);
      if (!psHas && !nsHas) continue;
      logUpdate.push({
        id: l.id,
        previous_snapshot: psHas ? replaceId(l.previous_snapshot, oldId, newId) : l.previous_snapshot,
        new_snapshot: nsHas ? replaceId(l.new_snapshot, oldId, newId) : l.new_snapshot,
      });
    }
    if (logUpdate.length > 0) await sr.entities.ExpenseEditLog.bulkUpdate(logUpdate);

    // 5) Re-sync member_user_ids across all entities.
    await syncTripMembership(sr, tripId);

    return Response.json({ ok: true, trip_id: tripId, member });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}

function migrateKeys(obj, oldId, newId) {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    out[k === oldId ? newId : k] = v;
  }
  return out;
}

function replaceId(value, oldId, newId) {
  if (value == null) return value;
  if (typeof value === 'string') return value.split(oldId).join(newId);
  if (Array.isArray(value)) return value.map((v) => replaceId(v, oldId, newId));
  if (typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[replaceId(k, oldId, newId)] = replaceId(v, oldId, newId);
    }
    return out;
  }
  return value;
}