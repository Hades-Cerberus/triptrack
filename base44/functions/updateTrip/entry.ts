import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

const ALLOWED = [
  'name', 'description', 'destination', 'start_date', 'end_date',
  'currency', 'currency_symbol', 'split_method', 'invite_code',
  'theme_palette', 'cover_image_url', 'background_image_url',
];

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const { trip_id, payload } = body || {};
    if (!trip_id) return Response.json({ error: 'trip_id required' }, { status: 400 });
    if (!payload || typeof payload !== 'object') return Response.json({ error: 'payload required' }, { status: 400 });

    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const sr = base44.asServiceRole;

    const trip = await sr.entities.Trip.get(trip_id);
    if (!trip) return Response.json({ error: 'Trip not found' }, { status: 404 });

    // Authorize: trip creator, or an admin/co_admin TripMember.
    const isCreator = trip.created_by_id === user.id;
    let isManager = false;
    if (!isCreator) {
      const matches = await sr.entities.TripMember.filter({ trip_id, user_id: user.id });
      const member = matches[0];
      isManager = !!(member && (member.role === 'admin' || member.role === 'co_admin'));
    }
    if (!isCreator && !isManager) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const clean = {};
    ALLOWED.forEach((k) => { if (payload[k] !== undefined) clean[k] = payload[k]; });

    const updated = await sr.entities.Trip.update(trip_id, clean);
    return Response.json({ ok: true, record: updated });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}