export function stripBuiltins(o) {
  const { id, created_date, updated_date, created_by_id, ...rest } = o || {};
  return rest;
}

// Returns a 403 Response if the trip is a read-only demo trip, otherwise null.
export async function getDemoGuardError(sr, tripId) {
  const trip = await sr.entities.Trip.get(tripId).catch(() => null);
  if (trip && trip.is_demo) return Response.json({ error: 'Demo trips are read-only' }, { status: 403 });
  return null;
}

// Returns { user, sr, expense } on success, or { error: Response } on failure.
export async function authorizeExpenseAction(base44, expenseId) {
  const user = await base44.auth.me();
  if (!user) return { error: Response.json({ error: "Unauthorized" }, { status: 401 }) };
  const sr = base44.asServiceRole;
  const expense = await sr.entities.Expense.get(expenseId);
  if (!expense) return { error: Response.json({ error: "Expense not found" }, { status: 404 }) };

  const isOwner = expense.paid_by === user.id || expense.created_by_id === user.id;
  let isManager = false;
  if (!isOwner && expense.trip_id) {
    const matches = await sr.entities.TripMember.filter({
      trip_id: expense.trip_id,
      user_id: user.id,
    });
    const member = matches[0];
    isManager = !!(member && (member.role === "admin" || member.role === "co_admin"));
  }
  if (!isOwner && !isManager) {
    return { error: Response.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return { user, sr, expense };
}