import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { getTripIfMember, syncTripMembership } from '../../shared/membershipSync.ts';

function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

// Reset Splits: redistributes each removed (ghost) member's share among the
// remaining participants on every expense that still references them, flags
// those expenses for in-place review, and permanently deletes the ghost
// TripMember records that are no longer referenced as a sole payer.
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

    const myMembership = (await sr.entities.TripMember.filter({ trip_id: tripId, user_id: user.id }))[0];
    const isManager = !!(myMembership && (myMembership.role === 'admin' || myMembership.role === 'co_admin'));
    if (!isManager) return Response.json({ error: 'Only admins can reset splits' }, { status: 403 });

    const members = await sr.entities.TripMember.filter({ trip_id: tripId });
    const ghosts = members.filter((m) => m.status === 'ghost' && m.user_id);
    if (ghosts.length === 0) {
      return Response.json({ ok: true, message: 'No removed members to reset.', ghostsDeleted: 0, expensesFlagged: 0 });
    }
    const ghostIds = new Set(ghosts.map((g) => g.user_id));

    const expenses = await sr.entities.Expense.filter({ trip_id: tripId });
    const activeExpenses = expenses.filter((e) => !e.soft_deleted);

    let flaggedCount = 0;
    const stillReferencedGhosts = new Set();

    for (const e of activeExpenses) {
      const referencesGhost =
        (e.paid_by && ghostIds.has(e.paid_by)) ||
        (Array.isArray(e.split_between) && e.split_between.some((u) => ghostIds.has(u))) ||
        (e.payers && Object.keys(e.payers).some((u) => ghostIds.has(u))) ||
        (e.shares && Object.keys(e.shares).some((u) => ghostIds.has(u))) ||
        (e.exact_amounts && Object.keys(e.exact_amounts).some((u) => ghostIds.has(u)));
      if (!referencesGhost) continue;

      const patch = { needs_review: true };

      // --- Participants: remove ghosts and redistribute their share ---
      const splitBetween = Array.isArray(e.split_between) ? e.split_between.slice() : [];
      const ghostParticipants = splitBetween.filter((u) => ghostIds.has(u));
      if (ghostParticipants.length > 0) {
        const remaining = splitBetween.filter((u) => !ghostIds.has(u));
        const mode = e.split_mode || 'equal';
        if (mode === 'percentage' && e.shares) {
          const ghostPct = ghostParticipants.reduce((s, u) => s + (e.shares[u] || 0), 0);
          const newShares = {};
          Object.keys(e.shares).forEach((u) => { if (!ghostIds.has(u)) newShares[u] = e.shares[u]; });
          if (remaining.length > 0 && ghostPct > 0) {
            const per = ghostPct / remaining.length;
            remaining.forEach((u) => { newShares[u] = round2((newShares[u] || 0) + per); });
          }
          patch.shares = newShares;
        } else if (mode === 'exact' && e.exact_amounts) {
          const ghostExact = ghostParticipants.reduce((s, u) => s + (e.exact_amounts[u] || 0), 0);
          const newExact = {};
          Object.keys(e.exact_amounts).forEach((u) => { if (!ghostIds.has(u)) newExact[u] = e.exact_amounts[u]; });
          if (remaining.length > 0 && ghostExact > 0) {
            const per = ghostExact / remaining.length;
            remaining.forEach((u) => { newExact[u] = round2((newExact[u] || 0) + per); });
          }
          patch.exact_amounts = newExact;
        } else if (mode === 'shares' && e.shares) {
          const newShares = {};
          Object.keys(e.shares).forEach((u) => { if (!ghostIds.has(u)) newShares[u] = e.shares[u]; });
          patch.shares = newShares;
        }
        patch.split_between = remaining;
      }

      // --- Payers ---
      const hasMultiPayer = e.payers && Object.keys(e.payers).length > 0;
      if (hasMultiPayer) {
        const payerEntries = Object.entries(e.payers);
        const ghostPayerTotal = payerEntries
          .filter(([u]) => ghostIds.has(u))
          .reduce((s, [, v]) => s + (Number(v) || 0), 0);
        const remainingPayers = {};
        payerEntries.forEach(([u, v]) => { if (!ghostIds.has(u)) remainingPayers[u] = v; });
        if (ghostPayerTotal > 0 && Object.keys(remainingPayers).length > 0) {
          const per = ghostPayerTotal / Object.keys(remainingPayers).length;
          Object.keys(remainingPayers).forEach((u) => {
            remainingPayers[u] = round2((Number(remainingPayers[u]) || 0) + per);
          });
        }
        patch.payers = remainingPayers;
        if (e.paid_by && ghostIds.has(e.paid_by)) {
          const firstRemaining = Object.keys(remainingPayers)[0];
          if (firstRemaining) {
            const payerMember = members.find((m) => m.user_id === firstRemaining);
            patch.paid_by = firstRemaining;
            patch.paid_by_name = payerMember?.user_name || e.paid_by_name;
            patch.paid_by_avatar_url = payerMember?.avatar_url || null;
          } else {
            stillReferencedGhosts.add(e.paid_by);
          }
        }
      } else if (e.paid_by && ghostIds.has(e.paid_by)) {
        stillReferencedGhosts.add(e.paid_by);
      }

      // --- participant_names: strip ghosts ---
      if (e.participant_names && typeof e.participant_names === 'object') {
        const newNames = {};
        Object.entries(e.participant_names).forEach(([u, nm]) => {
          if (!ghostIds.has(u)) newNames[u] = nm;
        });
        patch.participant_names = newNames;
      }

      // --- line_items: strip ghosts from assigned_to ---
      if (Array.isArray(e.line_items) && e.line_items.length > 0) {
        patch.line_items = e.line_items.map((li) => ({
          ...li,
          assigned_to: Array.isArray(li.assigned_to)
            ? li.assigned_to.filter((u) => !ghostIds.has(u))
            : li.assigned_to,
        }));
      }

      await sr.entities.Expense.update(e.id, patch);
      flaggedCount++;
    }

    // --- Strip ghost IDs from subgroups ---
    const subgroups = await sr.entities.Subgroup.filter({ trip_id: tripId });
    for (const sg of subgroups) {
      if (Array.isArray(sg.member_ids) && sg.member_ids.some((u) => ghostIds.has(u))) {
        await sr.entities.Subgroup.update(sg.id, {
          member_ids: sg.member_ids.filter((u) => !ghostIds.has(u)),
        });
      }
    }

    // --- Delete ghost records no longer referenced as a sole payer ---
    const toDelete = ghosts.filter((g) => !stillReferencedGhosts.has(g.user_id));
    for (const g of toDelete) {
      await sr.entities.TripMember.delete(g.id);
    }

    // --- Re-sync membership (recomputes member_user_ids, repairs any orphans) ---
    await syncTripMembership(sr, tripId);

    return Response.json({
      ok: true,
      ghostsDeleted: toDelete.length,
      ghostsKept: stillReferencedGhosts.size,
      expensesFlagged: flaggedCount,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}