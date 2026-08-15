// Split calculation engine for TripSplitter
// Methods: 'simple', 'equal', 'debt_settlement'

export function calculateSplits(expenses, members, method) {
  const total = expenses.reduce((sum, e) => sum + (e.amount || 0), 0);
  const paidByMember = {};
  members.forEach((m) => {
    paidByMember[m.user_id] = 0;
  });
  expenses.forEach((e) => {
    if (paidByMember[e.paid_by] !== undefined) {
      paidByMember[e.paid_by] += e.amount || 0;
    }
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

  // equal & debt_settlement both use equal shares
  const share = members.length > 0 ? total / members.length : 0;
  perMember.forEach((pm) => {
    pm.owes = round2(share);
    pm.balance = round2(pm.paid - share); // positive = is owed money, negative = owes
  });

  if (method === "equal") {
    return {
      total: round2(total),
      share: round2(share),
      perMember,
      transactions: [],
      methodLabel: "Equal — Split evenly",
    };
  }

  // debt_settlement: minimize number of transactions
  const transactions = settleDebts(perMember);
  return {
    total: round2(total),
    share: round2(share),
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