import { syncTripMembership } from './membershipSync.ts';

// Case- and whitespace-insensitive name comparison for guest/member matching.
export function normalizeName(name?: string): string {
  return (name || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

// Rewrites every expense / subgroup / edit-log reference from oldId to newId,
// then re-syncs member_user_ids across all trip entities. Shared by the
// join-time auto-merge and the admin merge-duplicate control.
export async function migrateMemberReferences(sr, tripId, oldId, newId, realName, avatarUrl) {
  // 1) Expenses
  const expenses = await sr.entities.Expense.filter({ trip_id: tripId });
  const toUpdate = [];
  for (const e of expenses) {
    const next = {};
    let changed = false;
    if (e.paid_by === oldId) {
      next.paid_by = newId;
      next.paid_by_name = realName;
      next.paid_by_avatar_url = avatarUrl || null;
      changed = true;
    }
    if (Array.isArray(e.split_between) && e.split_between.includes(oldId)) {
      next.split_between = e.split_between.map((id) => (id === oldId ? newId : id));
      changed = true;
    }
    if (e.shares && oldId in e.shares) { next.shares = migrateKeys(e.shares, oldId, newId); changed = true; }
    if (e.exact_amounts && oldId in e.exact_amounts) { next.exact_amounts = migrateKeys(e.exact_amounts, oldId, newId); changed = true; }
    if (e.payers && oldId in e.payers) { next.payers = migrateKeys(e.payers, oldId, newId); changed = true; }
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

  // 2) Subgroups
  const subgroups = await sr.entities.Subgroup.filter({ trip_id: tripId });
  const sgUpdate = [];
  for (const s of subgroups) {
    if (Array.isArray(s.member_ids) && s.member_ids.includes(oldId)) {
      sgUpdate.push({ id: s.id, member_ids: s.member_ids.map((id) => (id === oldId ? newId : id)) });
    }
  }
  if (sgUpdate.length > 0) await sr.entities.Subgroup.bulkUpdate(sgUpdate);

  // 3) Edit-log snapshots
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

  // 4) Re-sync member_user_ids across all entities
  await syncTripMembership(sr, tripId);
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

// Whether a user_id is still referenced by any expense or subgroup in the trip.
// Used to decide ghost-vs-delete on member removal: if referenced, the member
// is kept as a ghost so historical expenses keep reconciling.
export async function isMemberReferenced(sr, tripId, userId): Promise<boolean> {
  if (!userId) return false;
  const expenses = await sr.entities.Expense.filter({ trip_id: tripId });
  for (const e of expenses) {
    if (e.paid_by === userId) return true;
    if (Array.isArray(e.split_between) && e.split_between.includes(userId)) return true;
    if (e.shares && Object.prototype.hasOwnProperty.call(e.shares, userId)) return true;
    if (e.exact_amounts && Object.prototype.hasOwnProperty.call(e.exact_amounts, userId)) return true;
    if (e.payers && Object.prototype.hasOwnProperty.call(e.payers, userId)) return true;
    if (Array.isArray(e.line_items)) {
      for (const li of e.line_items) {
        if (Array.isArray(li.assigned_to) && li.assigned_to.includes(userId)) return true;
      }
    }
  }
  const subgroups = await sr.entities.Subgroup.filter({ trip_id: tripId });
  for (const s of subgroups) {
    if (Array.isArray(s.member_ids) && s.member_ids.includes(userId)) return true;
  }
  return false;
}

// Fuzzy name comparison for guest/member auto-merge on join: matches on
// trimmed, case-insensitive equality; per-token Levenshtein distance <= 1; or
// identical token sets regardless of order.
export function fuzzyNameMatch(a?: string, b?: string): boolean {
  const na = normalizeName(a);
  const nb = normalizeName(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  const ta = na.split(' ');
  const tb = nb.split(' ');
  if (ta.length !== tb.length) return false;
  if (ta.every((t, i) => levenshtein(t, tb[i]) <= 1)) return true;
  const sb = new Set(tb);
  if (ta.every((t) => sb.has(t))) return true;
  return false;
}

function levenshtein(a: string, b: string): number {
  const m = a.length, n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const prev = new Array(n + 1);
  const curr = new Array(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j];
  }
  return prev[n];
}