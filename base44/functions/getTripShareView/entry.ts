import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const code = String(body?.code || '').trim().toUpperCase();
    if (!code) return Response.json({ error: 'Code required' }, { status: 400 });

    const trips = await base44.asServiceRole.entities.Trip.filter({ invite_code: code });
    const trip = trips[0];
    if (!trip) return Response.json({ error: 'Trip not found' }, { status: 404 });

    const [members, expenses] = await Promise.all([
      base44.asServiceRole.entities.TripMember.filter({ trip_id: trip.id }),
      base44.asServiceRole.entities.Expense.filter({ trip_id: trip.id }),
    ]);
    const active = members.filter((m) => m.user_id && (!m.status || m.status === 'claimed'));

    const paidBy = {};
    const owesBy = {};
    active.forEach((m) => { paidBy[m.user_id] = 0; owesBy[m.user_id] = 0; });
    let total = 0;
    let pendingTotal = 0;

    expenses.forEach((e) => {
      const status = e.payment_status || 'paid';
      const paid = status === 'pending' ? 0 : status === 'partial' ? (e.amount_paid || 0) : (e.amount || 0);
      const pending = Math.max(0, (e.amount || 0) - paid);
      total += paid;
      pendingTotal += pending;
      const parts = (e.split_between && e.split_between.length) ? e.split_between : active.map((m) => m.user_id);
      const count = parts.length || 1;
      if (paidBy[e.paid_by] !== undefined) paidBy[e.paid_by] += paid;
      parts.forEach((uid) => { if (owesBy[uid] !== undefined) owesBy[uid] += paid / count; });
    });

    const memberBalances = active.map((m) => ({
      name: m.user_name,
      avatar_url: m.avatar_url || null,
      paid: round2(paidBy[m.user_id] || 0),
      owes: round2(owesBy[m.user_id] || 0),
      balance: round2((paidBy[m.user_id] || 0) - (owesBy[m.user_id] || 0)),
    }));

    return Response.json({
      trip: {
        name: trip.name,
        destination: trip.destination,
        currency: trip.currency,
        currency_symbol: trip.currency_symbol,
      },
      total: round2(total),
      pendingTotal: round2(pendingTotal),
      members: memberBalances,
      transactions: settle(memberBalances),
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}

function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function settle(balances) {
  const debtors = balances.filter((b) => b.balance < -0.01).sort((a, b) => a.balance - b.balance);
  const creditors = balances.filter((b) => b.balance > 0.01).sort((a, b) => a.balance - b.balance);
  const tx = [];
  let i = 0;
  let j = 0;
  const d = debtors.map((x) => -x.balance);
  const c = creditors.map((x) => x.balance);
  while (i < debtors.length && j < creditors.length) {
    const amt = Math.min(d[i], c[j]);
    tx.push({ from: debtors[i].name, to: creditors[j].name, amount: round2(amt) });
    d[i] = round2(d[i] - amt);
    c[j] = round2(c[j] - amt);
    if (d[i] < 0.01) i++;
    if (c[j] < 0.01) j++;
  }
  return tx;
}