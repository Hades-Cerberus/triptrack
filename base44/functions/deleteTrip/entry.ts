import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await req.json().catch(() => ({}));
    const tripId = body?.trip_id;
    if (!tripId) return Response.json({ error: 'trip_id required' }, { status: 400 });

    const sr = base44.asServiceRole;
    // Authorize: must be a trip admin/co-admin or a platform admin.
    const memberships = await sr.entities.TripMember.filter({ trip_id: tripId });
    const mine = memberships.find((m) => m.user_id === user.id);
    const isTripAdmin = mine && (mine.role === 'admin' || mine.role === 'co_admin');
    const isPlatformAdmin = user.role === 'admin';
    if (!isTripAdmin && !isPlatformAdmin) {
      return Response.json({ error: 'Only trip admins can delete this trip' }, { status: 403 });
    }

    const now = new Date().toISOString();
    await sr.entities.Trip.update(tripId, { soft_deleted: true, deleted_at: now });
    // Soft-delete the trip's expenses too, so they stop counting toward balances.
    await sr.entities.Expense.updateMany(
      { trip_id: tripId },
      { $set: { soft_deleted: true, deleted_at: now } }
    );
    return Response.json({ ok: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}