import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const userId = user.id;
    const sr = base44.asServiceRole;

    // 1. Expenses the user recorded (paid_by) on any trip.
    await sr.entities.Expense.deleteMany({ paid_by: userId });

    // 2. Trips the user owns: delete their full data graph in dependency order.
    const myTrips = await sr.entities.Trip.filter({ created_by_id: userId });
    const myTripIds = myTrips.map((t) => t.id);
    if (myTripIds.length) {
      await sr.entities.Expense.deleteMany({ trip_id: { $in: myTripIds } });
      await sr.entities.Subgroup.deleteMany({ trip_id: { $in: myTripIds } });
      await sr.entities.JoinRequest.deleteMany({ trip_id: { $in: myTripIds } });
      await sr.entities.TripMember.deleteMany({ trip_id: { $in: myTripIds } });
      await sr.entities.Trip.deleteMany({ id: { $in: myTripIds } });
    }

    // 3. The user's memberships and join requests on other trips.
    await sr.entities.TripMember.deleteMany({ user_id: userId });
    await sr.entities.JoinRequest.deleteMany({ user_id: userId });

    return Response.json({ success: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}