// Split calculation engine for TripTrack
// Per-expense split modes: 'equal' | 'percentage' | 'shares' | 'exact'
// Multiple payers supported via expense.payers (map user_id -> amount).
// Each expense is divided among its own participant set:
//   expense.split_between (if non-empty) -> subgroup.member_ids -> all trip members
// Paid amounts feed current balances; pending amounts are tracked separately as upcoming.

// A trip member that participates in splits/payments: registered (claimed) or a
// no-signup "guest" with a synthetic user_id. Excludes pending/invited placeholders.
export function isParticipantMember(m) {
  return (
    !!m.user_id &&
    (!m.status || m.status === "claimed" || m.status === "guest" || m.status === "ghost")
  );
}

// Stable synthetic id for no-signup guest members so split_between/shares/payers
// (keyed on user_id) keep working without changes.
export function normalizeName(name) {
  return (name || "").trim().toLowerCase().replace(/\s+/g, " ");
}

export function generateGuestUserId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return "guest_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

// Relaxed name match for guest/member auto-merge: a short guest name matches a
// longer real name that contains it (case/whitespace-insensitive). True on
// equality, full-string containment, or one token set being a subset of the other.
export function relaxedNameMatch(a, b) {
  const na = normalizeName(a);
  const nb = normalizeName(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.includes(nb) || nb.includes(na)) return true;
  const ta = na.split(" ");
  const tb = nb.split(" ");
  const sa = new Set(ta);
  const sb = new Set(tb);
  if (ta.every((t) => sb.has(t)) || tb.every((t) => sa.has(t))) return true;
  return false;
}

export function getAmountPaid(e) {
  const status = e.payment_status || "paid";
  if (status === "pending") return 0;
  if (status === "partial") return e.amount_paid || 0;
  return e.amount || 0;
}

export function getAmountPending(e) {
  return Math.max(0, (e.amount || 0) - getAmountPaid(e));
}

export function isPartiallyPaid(e) {
  return getAmountPending(e) > 0.01;
}

export function isSoftDeleted(e) {
  return !!e?.soft_deleted;
}

export function isActive(e) {
  return !isSoftDeleted(e);
}

// A needs_review expense whose payer is still a removed (ghost) member is in
// limbo — the payment can't be attributed to anyone — so it is excluded from
// balance math until an admin reassigns the payer. Co-payer or participant-only
// flagged expenses (already redistributed) are counted normally.
export function isPayerUnresolved(expense, ghostIds) {
  if (!expense.needs_review) return false;
  const payerMap = getPayerMap(expense);
  const payerIds = Object.keys(payerMap);
  if (payerIds.length === 0) return true;
  return payerIds.every((id) => ghostIds.has(id));
}

export function getExpenseParticipants(expense, subgroups, allMemberIds) {
  if (expense.split_between && expense.split_between.length > 0) {
    return expense.split_between;
  }
  if (expense.subgroup_id) {
    const sg = subgroups.find((s) => s.id === expense.subgroup_id);
    if (sg && sg.member_ids && sg.member_ids.length > 0) {
      return sg.member_ids;
    }
  }
  return allMemberIds;
}

// Returns a map user_id -> amount-owed for the PAID portion of an expense.
export function getOweMap(expense, participants) {
  const paid = getAmountPaid(expense);
  const count = participants.length || 1;
  const mode = expense.split_mode || "equal";
  const oweMap = {};
  if (mode === "exact" && expense.exact_amounts) {
    const total = participants.reduce((s, uid) => s + (expense.exact_amounts[uid] || 0), 0) || 1;
    participants.forEach((uid) => {
      oweMap[uid] = (paid * (expense.exact_amounts[uid] || 0)) / total;
    });
  } else if (mode === "percentage" && expense.shares) {
    participants.forEach((uid) => {
      oweMap[uid] = (paid * (expense.shares[uid] || 0)) / 100;
    });
  } else if (mode === "shares" && expense.shares) {
    const totalShares =
      participants.reduce((s, uid) => s + (expense.shares[uid] || 0), 0) || 1;
    participants.forEach((uid) => {
      oweMap[uid] = (paid * (expense.shares[uid] || 0)) / totalShares;
    });
  } else {
    const per = paid / count;
    participants.forEach((uid) => {
      oweMap[uid] = per;
    });
  }
  return oweMap;
}

// Returns a map user_id -> amount-paid credited for an expense (handles multi-payer).
export function getPayerMap(expense) {
  const paid = getAmountPaid(expense);
  if (expense.payers && Object.keys(expense.payers).length > 0) {
    return expense.payers;
  }
  if (expense.paid_by) {
    return { [expense.paid_by]: paid };
  }
  return {};
}

// Build the effective member roster for a set of expenses: starts from the
// given members (claimed/guest/ghost) and synthesizes a ghost entry for any
// participant/payer id that no longer has a TripMember row, so no payer or
// participant is ever dropped and sum(paid) == sum(owed) per expense.
export function buildMemberRoster(members, expenses, subgroups = []) {
  const roster = members.filter(isParticipantMember);
  const byId = {};
  roster.forEach((m) => { byId[m.user_id] = m; });
  const nameFor = {};
  (expenses || []).forEach((e) => {
    if (e.paid_by && e.paid_by_name) nameFor[e.paid_by] = e.paid_by_name;
    if (e.participant_names && typeof e.participant_names === "object") {
      Object.entries(e.participant_names).forEach(([uid, nm]) => {
        if (uid && nm && !nameFor[uid]) nameFor[uid] = nm;
      });
    }
  });
  const ensure = (uid) => {
    if (!uid || byId[uid]) return;
    byId[uid] = {
      user_id: uid,
      user_name: nameFor[uid] || "Removed member",
      status: "ghost",
      avatar_url: null,
    };
    roster.push(byId[uid]);
  };
  (expenses || []).forEach((e) => {
    const participants = getExpenseParticipants(e, subgroups, roster.map((m) => m.user_id));
    participants.forEach(ensure);
    const payerMap = getPayerMap(e);
    Object.keys(payerMap).forEach(ensure);
  });
  return roster;
}

export function calculateSplits(expenses, members, method, subgroups = []) {
  members = buildMemberRoster(members, expenses, subgroups);
  const ghostIds = new Set(
    members.filter((m) => m.status === "ghost").map((m) => m.user_id)
  );
  const active = expenses.filter((e) => isActive(e) && !isPayerUnresolved(e, ghostIds));
  const paidTotal = active.reduce((sum, e) => sum + getAmountPaid(e), 0);
  const pendingTotal = active.reduce((sum, e) => sum + getAmountPending(e), 0);
  const allMemberIds = members.map((m) => m.user_id);

  const paidByMember = {};
  const owesByMember = {};
  const pendingByMember = {};
  members.forEach((m) => {
    paidByMember[m.user_id] = 0;
    owesByMember[m.user_id] = 0;
    pendingByMember[m.user_id] = 0;
  });

  active.forEach((e) => {
    const participants = getExpenseParticipants(e, subgroups, allMemberIds);
    const paid = getAmountPaid(e);
    const pending = getAmountPending(e);

    // Credit payers
    const payerMap = getPayerMap(e);
    Object.entries(payerMap).forEach(([uid, amt]) => {
      if (paidByMember[uid] !== undefined) paidByMember[uid] += amt;
    });

    // Owes
    const oweMap = getOweMap(e, participants);
    participants.forEach((uid) => {
      if (owesByMember[uid] !== undefined) owesByMember[uid] += oweMap[uid] || 0;
    });

    // Pending split equally among participants
    const perPending = pending / (participants.length || 1);
    participants.forEach((uid) => {
      if (pendingByMember[uid] !== undefined) pendingByMember[uid] += perPending;
    });
  });

  const perMember = members.map((m) => ({
    member: m,
    paid: round2(paidByMember[m.user_id] || 0),
    owes: 0,
    balance: 0,
    pending: round2(pendingByMember[m.user_id] || 0),
  }));

  // Ghost (removed) members still factor into the balance math above so active
  // members' balances reflect ghost-paid expenses, but they are hidden from the
  // settlement page entirely — both the per-member list and the settlement plan.
  const visiblePerMember = perMember.filter((pm) => pm.member.status !== "ghost");

  if (method === "simple") {
    visiblePerMember.forEach((pm) => {
      pm.owes = pm.paid;
      pm.balance = 0;
    });
    return {
      total: round2(paidTotal),
      pendingTotal: round2(pendingTotal),
      share: null,
      perMember: visiblePerMember,
      pendingByMember,
      transactions: [],
      methodLabel: "Simple — Each pays their own",
    };
  }

  visiblePerMember.forEach((pm) => {
    pm.owes = round2(owesByMember[pm.member.user_id] || 0);
    pm.balance = round2(pm.paid - pm.owes);
  });

  const avgShare = visiblePerMember.length > 0 ? paidTotal / visiblePerMember.length : 0;

  if (method === "equal") {
    return {
      total: round2(paidTotal),
      pendingTotal: round2(pendingTotal),
      share: round2(avgShare),
      perMember: visiblePerMember,
      pendingByMember,
      transactions: [],
      methodLabel: "Equal — Split among participants",
    };
  }

  const transactions = settleDebts(visiblePerMember);
  return {
    total: round2(paidTotal),
    pendingTotal: round2(pendingTotal),
    share: round2(avgShare),
    perMember: visiblePerMember,
    pendingByMember,
    transactions,
    methodLabel: "Debt Settlement — Minimized transactions",
  };
}

function settleDebts(perMember) {
  const debtors = perMember
    .filter((b) => b.balance < -0.01)
    .sort((a, b) => a.balance - b.balance);
  const creditors = perMember
    .filter((b) => b.balance > 0.01)
    .sort((a, b) => a.balance - b.balance);

  const transactions = [];
  let i = 0;
  let j = 0;
  const dBal = debtors.map((d) => Math.abs(d.balance));
  const cBal = creditors.map((c) => c.balance);

  while (i < debtors.length && j < creditors.length) {
    const amount = Math.min(dBal[i], cBal[j]);
    transactions.push({
      from: debtors[i].member,
      to: creditors[j].member,
      amount: round2(amount),
    });
    dBal[i] = round2(dBal[i] - amount);
    cBal[j] = round2(cBal[j] - amount);
    if (dBal[i] < 0.01) i++;
    if (cBal[j] < 0.01) j++;
  }
  return transactions;
}

function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}