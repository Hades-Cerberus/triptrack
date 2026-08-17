import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const code = String(body?.code || '').trim().toUpperCase();
    if (!code) return Response.json({ error: 'Code required' }, { status: 400 });

    const sr = base44.asServiceRole;
    const trips = await sr.entities.Trip.filter({ invite_code: code });
    const trip = trips[0];
    if (!trip) return Response.json({ error: 'Trip not found' }, { status: 404 });

    const [members, expenses, subgroups] = await Promise.all([
      sr.entities.TripMember.filter({ trip_id: trip.id }),
      sr.entities.Expense.filter({ trip_id: trip.id }),
      sr.entities.Subgroup.filter({ trip_id: trip.id }),
    ]);
    const active = members.filter((m) => m.user_id && (!m.status || m.status === 'claimed'));
    const activeExpenses = expenses.filter((e) => !e.soft_deleted);
    const allMemberIds = active.map((m) => m.user_id);

    const paidBy = {};
    const owesBy = {};
    active.forEach((m) => { paidBy[m.user_id] = 0; owesBy[m.user_id] = 0; });
    let total = 0;
    let pendingTotal = 0;

    activeExpenses.forEach((e) => {
      const paid = amountPaid(e);
      const pending = Math.max(0, (e.amount || 0) - paid);
      total += paid;
      pendingTotal += pending;

      const participants = expenseParticipants(e, subgroups, allMemberIds);
      const pMap = payerMapOf(e);
      Object.entries(pMap).forEach(([uid, amt]) => {
        if (paidBy[uid] !== undefined) paidBy[uid] += amt;
      });
      const oMap = oweMapOf(e, participants);
      participants.forEach((uid) => {
        if (owesBy[uid] !== undefined) owesBy[uid] += oMap[uid] || 0;
      });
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

// Mirrors src/lib/splitCalculator.js so the public view matches in-app splits.
function amountPaid(e) {
  const status = e.payment_status || 'paid';
  if (status === 'pending') return 0;
  if (status === 'partial') return e.amount_paid || 0;
  return e.amount || 0;
}

function expenseParticipants(expense, subgroups, allMemberIds) {
  if (expense.split_between && expense.split_between.length > 0) return expense.split_between;
  if (expense.subgroup_id) {
    const sg = subgroups.find((s) => s.id === expense.subgroup_id);
    if (sg && sg.member_ids && sg.member_ids.length > 0) return sg.member_ids;
  }
  return allMemberIds;
}

function payerMapOf(expense) {
  const paid = amountPaid(expense);
  if (expense.payers && Object.keys(expense.payers).length > 0) return expense.payers;
  if (expense.paid_by) return { [expense.paid_by]: paid };
  return {};
}

function oweMapOf(expense, participants) {
  const paid = amountPaid(expense);
  const count = participants.length || 1;
  const mode = expense.split_mode || 'equal';
  const oweMap = {};
  if (mode === 'exact' && expense.exact_amounts) {
    const tot = participants.reduce((s, uid) => s + (expense.exact_amounts[uid] || 0), 0) || 1;
    participants.forEach((uid) => { oweMap[uid] = (paid * (expense.exact_amounts[uid] || 0)) / tot; });
  } else if (mode === 'percentage' && expense.shares) {
    participants.forEach((uid) => { oweMap[uid] = (paid * (expense.shares[uid] || 0)) / 100; });
  } else if (mode === 'shares' && expense.shares) {
    const tot = participants.reduce((s, uid) => s + (expense.shares[uid] || 0), 0) || 1;
    participants.forEach((uid) => { oweMap[uid] = (paid * (expense.shares[uid] || 0)) / tot; });
  } else {
    const per = paid / count;
    participants.forEach((uid) => { oweMap[uid] = per; });
  }
  return oweMap;
}

function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function settle(balances) {
  const debtors = balances.filter((b) => b.balance < -0.01).sort((a, b) => a.balance - b.balance);
  const creditors = balances.filter((b) => b.balance > 0.01).sort((a, b) => b.balance - b.balance);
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