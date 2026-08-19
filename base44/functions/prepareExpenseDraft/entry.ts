import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { getTripIfMember } from '../../shared/membershipSync.ts';

// Validates and normalizes an expense draft collected by the Expense Helper
// agent against the caller's trip. Returns a clean draft the Add Expense form
// can apply. Does NOT create any records — the user confirms via Save.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await req.json().catch(() => ({}));
    const tripId = String(body?.trip_id || '');
    if (!tripId) return Response.json({ error: 'trip_id required' }, { status: 400 });

    const sr = base44.asServiceRole;
    const trip = await getTripIfMember(sr, tripId, user.id);
    if (!trip) return Response.json({ error: 'Not a member of this trip' }, { status: 403 });

    const [members, subgroups] = await Promise.all([
      sr.entities.TripMember.filter({ trip_id: tripId }),
      sr.entities.Subgroup.filter({ trip_id: tripId }),
    ]);

    // Resolve subgroup by id or name.
    let subgroup = null;
    if (body.subgroup_id) subgroup = subgroups.find((s) => s.id === body.subgroup_id);
    if (!subgroup && body.subgroup_name) {
      const want = String(body.subgroup_name).toLowerCase();
      subgroup = subgroups.find((s) => String(s.name).toLowerCase() === want);
    }
    if (!subgroup) {
      return Response.json({
        error: 'Invalid category. Available: ' + subgroups.map((s) => s.name).join(', '),
      }, { status: 400 });
    }

    // Build lookup maps for resolving names -> user_ids.
    const byUserId = new Map(members.map((m) => [m.user_id, m]));
    const byName = new Map(members.map((m) => [String(m.user_name || '').toLowerCase(), m]));
    const resolveId = (v) => {
      if (!v) return null;
      const s = String(v);
      if (byUserId.has(s)) return s;
      const m = byName.get(s.toLowerCase());
      return m?.user_id || null;
    };

    // Resolve split_between (ids or names); default to subgroup members.
    let splitBetween = [];
    if (Array.isArray(body.split_between)) {
      splitBetween = body.split_between.map(resolveId).filter(Boolean);
    }
    if (splitBetween.length === 0) {
      const sgIds = subgroup.member_ids && subgroup.member_ids.length > 0
        ? subgroup.member_ids
        : members.map((m) => m.user_id).filter(Boolean);
      splitBetween = sgIds.filter((id) => byUserId.has(id));
    }

    // Resolve multiple payers (object of id/name -> amount).
    let payers = null;
    if (body.payers && typeof body.payers === 'object' && Object.keys(body.payers).length > 0) {
      const resolved = {};
      for (const [k, v] of Object.entries(body.payers)) {
        const uid = resolveId(k);
        if (uid) resolved[uid] = Number(v) || 0;
      }
      payers = Object.keys(resolved).length > 0 ? resolved : null;
    }

    const amount = Number(body.amount);
    if (!amount || amount <= 0) {
      return Response.json({ error: 'A positive amount is required' }, { status: 400 });
    }

    const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
    const splitMode = ['equal', 'percentage', 'shares', 'exact'].includes(body.split_mode)
      ? body.split_mode
      : 'equal';

    const draft = {
      trip_id: tripId,
      subgroup_id: subgroup.id,
      subgroup_name: subgroup.name,
      description: String(body.description || '').trim(),
      amount: round2(amount),
      tax: body.tax != null ? round2(Number(body.tax) || 0) : 0,
      date: body.date || new Date().toISOString().slice(0, 10),
      split_mode: splitMode,
      split_between: splitBetween,
      payers,
      multi_payer: Boolean(payers),
      currency: body.currency || trip.currency || 'USD',
    };

    return Response.json({ ok: true, draft });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}