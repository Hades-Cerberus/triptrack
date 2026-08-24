// Shared membership-sync helpers used by backend functions and the
// TripMember entity-trigger workflow. Keeps Trip.member_user_ids (and the
// denormalized copy on every child entity) in sync with the trip's actual
// TripMember rows, so RLS read rules can scope data to trip members without a
// cross-collection join (which RLS cannot express).

// Compute the canonical member_user_ids list for a trip: the trip creator plus
// every TripMember row that carries a user_id (claimed, guest, or invited-but-claimed).
export async function computeMemberUserIds(sr, tripId) {
  const trip = await sr.entities.Trip.get(tripId).catch(() => null);
  const members = await sr.entities.TripMember.filter({ trip_id: tripId });
  const ids = new Set();
  if (trip && trip.created_by_id) ids.add(trip.created_by_id);
  members.forEach((m) => {
    if (m.user_id) ids.add(m.user_id);
  });
  return [...ids];
}

// Create ghost TripMember rows for any expense-referenced user_id that no
// longer has a TripMember row, recovering a display name from the expense's
// denormalized participant_names / paid_by_name so legacy orphaned ids render
// with a real name + 'Removed' badge instead of 'Unknown participant'.
async function repairOrphanedMembers(sr, tripId, member_user_ids) {
  const members = await sr.entities.TripMember.filter({ trip_id: tripId });
  const byId = {};
  members.forEach((m) => { if (m.user_id) byId[m.user_id] = m; });
  const expenses = await sr.entities.Expense.filter({ trip_id: tripId });
  const nameFor = {};
  expenses.forEach((e) => {
    if (e.paid_by && e.paid_by_name) nameFor[e.paid_by] = e.paid_by_name;
    if (e.participant_names && typeof e.participant_names === "object") {
      Object.entries(e.participant_names).forEach(([uid, nm]) => {
        if (uid && nm && !nameFor[uid]) nameFor[uid] = nm;
      });
    }
  });
  const orphanIds = new Set();
  const collect = (id) => { if (id && !byId[id]) orphanIds.add(id); };
  expenses.forEach((e) => {
    collect(e.paid_by);
    if (Array.isArray(e.split_between)) e.split_between.forEach(collect);
    if (e.shares) Object.keys(e.shares).forEach(collect);
    if (e.exact_amounts) Object.keys(e.exact_amounts).forEach(collect);
    if (e.payers) Object.keys(e.payers).forEach(collect);
    if (Array.isArray(e.line_items)) {
      e.line_items.forEach((li) => {
        if (Array.isArray(li.assigned_to)) li.assigned_to.forEach(collect);
      });
    }
  });
  const toCreate = [];
  orphanIds.forEach((uid) => {
    toCreate.push({
      trip_id: tripId,
      user_id: uid,
      user_name: nameFor[uid] || "Removed member",
      role: "member",
      status: "ghost",
      member_user_ids,
    });
  });
  if (toCreate.length > 0) {
    await sr.entities.TripMember.bulkCreate(toCreate);
  }
  return toCreate.length;
}

// Recompute member_user_ids for a trip and propagate it to the trip and every
// child entity that carries trip_id. Called by the workflow on any real
// TripMember create/update/delete (the workflow condition filters out the
// member_user_ids-only updates this performs, so there is no feedback loop).
// Also repairs orphaned member references so no 'Unknown participant' appears.
export async function syncTripMembership(sr, tripId) {
  const member_user_ids = await computeMemberUserIds(sr, tripId);
  await repairOrphanedMembers(sr, tripId, member_user_ids);
  await sr.entities.Trip.update(tripId, { member_user_ids });
  await sr.entities.Expense.updateMany(
    { trip_id: tripId },
    { $set: { member_user_ids } }
  );
  await sr.entities.Subgroup.updateMany(
    { trip_id: tripId },
    { $set: { member_user_ids } }
  );
  await sr.entities.TripMember.updateMany(
    { trip_id: tripId },
    { $set: { member_user_ids } }
  );
  await sr.entities.ExpenseComment.updateMany(
    { trip_id: tripId },
    { $set: { member_user_ids } }
  );
  await sr.entities.ExpenseEditLog.updateMany(
    { trip_id: tripId },
    { $set: { member_user_ids } }
  );
  await sr.entities.JoinRequest.updateMany(
    { trip_id: tripId },
    { $set: { member_user_ids } }
  );
  return member_user_ids;
}

// Verify the caller is a member of the trip (member_user_ids includes user.id).
// Returns the trip record, or null if not a member / trip missing.
export async function getTripIfMember(sr, tripId, userId) {
  const trip = await sr.entities.Trip.get(tripId).catch(() => null);
  if (!trip) return null;
  const ids = trip.member_user_ids || [];
  if (!ids.includes(userId)) return null;
  return trip;
}