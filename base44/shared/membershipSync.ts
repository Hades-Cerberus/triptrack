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

// Recompute member_user_ids for a trip and propagate it to the trip and every
// child entity that carries trip_id. Called by the workflow on any real
// TripMember create/update/delete (the workflow condition filters out the
// member_user_ids-only updates this performs, so there is no feedback loop).
export async function syncTripMembership(sr, tripId) {
  const member_user_ids = await computeMemberUserIds(sr, tripId);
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