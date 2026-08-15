// Split calculation engine for TripSplitter
// Methods: 'simple', 'equal', 'debt_settlement'
// Each expense is divided among its own participant set:
//   expense.split_between (if non-empty) -> subgroup.member_ids -> all trip members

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

export function calculateSplits(expenses, members, method, subgroups = []) {
  members = members.filter((m) => m.user_id && (!m.status || m.status === "claimed"));
  const total = expenses.reduce((sum, e) => sum + (e.amount || 0), 0);
  const allMemberIds = members.map((m) => m.user_id);
  const paidByMember = {};
  members.forEach((m) => {
    paidByMember[m.user_id] = 0;
  });
  expenses.forEach((e) => {
    if (paidByMember[e.paid_by] !== undefined) {
      paidByMember[e.paid_by] += e.amount || 0;
    }
  });

  // Track how much each member owes across all expenses (subgroup-aware)
  const owesByMember = {};
  members.forEach((m) => {
    owesByMember[m.user_id] = 0;
  });

  expenses.forEach((e) => {
    const participants = getExpenseParticipants(e, subgroups, allMemberIds);
    const count = participants.length || 1;
    const perPerson = (e.amount || 0) / count;
    participants.forEach((uid) => {
      if (owesByMember[uid] !== undefined) {
        owesByMember[uid] += perPerson;
      }
    });
  });

  const perMember = members.map((m) => ({
    member: m,
    paid: round2(paidByMember[m.user_id] || 0),
    owes: 0,
    balance: 0,
  }));

  if (method === "simple") {
    // Each person is responsible for what they personally spent. No redistribution.
    perMember.forEach((pm) => {
      pm.owes = pm.paid;
      pm.balance = 0;
    });
    return {
      total: round2(total),
      share: null,
      perMember,
      transactions: [],
      methodLabel: "Simple — Each pays their own",
    };
  }

  // equal & debt_settlement use subgroup-aware shares (owesByMember)
  perMember.forEach((pm) => {
    pm.owes = round2(owesByMember[pm.member.user_id] || 0);
    pm.balance = round2(pm.paid - pm.owes); // positive = is owed money, negative = owes
  });

  const avgShare = members.length > 0 ? total / members.length : 0;

  if (method === "equal") {
    return {
      total: round2(total),
      share: round2(avgShare),
      perMember,
      transactions: [],
      methodLabel: "Equal — Split among participants",
    };
  }

  // debt_settlement: minimize number of transactions
  const transactions = settleDebts(perMember);
  return {
    total: round2(total),
    share: round2(avgShare),
    perMember,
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
    .sort((a, b) => b.balance - a.balance);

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