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