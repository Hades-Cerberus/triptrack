import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { DEFAULT_CATEGORIES } from '../../shared/defaultCategories.ts';

// Creates a trip, its admin TripMember (the creator), and the canonical
// default subgroups — all carrying member_user_ids so RLS read rules scope
// them to the creator immediately. The creator is the sole admin.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await req.json().catch(() => ({}));
    const name = String(body?.name || '').trim();
    if (!name) return Response.json({ error: 'Trip name required' }, { status: 400 });

    const sr = base44.asServiceRole;
    const inviteCode = Math.random().toString(36).substring(2, 8).toUpperCase();
    const member_user_ids = [user.id];
    const trip = await sr.entities.Trip.create({
      name,
      description: body.description || null,
      destination: body.destination || null,
      start_date: body.start_date || null,
      end_date: body.end_date || null,
      currency: body.currency || 'USD',
      currency_symbol: body.currency_symbol || '$',
      split_method: 'equal',
      invite_code: inviteCode,
      member_user_ids,
    });

    const adminName = user.display_name || user.full_name || user.email;
    await sr.entities.TripMember.create({
      trip_id: trip.id,
      user_id: user.id,
      user_name: adminName,
      user_email: user.email,
      avatar_url: user.avatar_url || null,
      role: 'admin',
      status: 'claimed',
      member_user_ids,
    });

    await sr.entities.Subgroup.bulkCreate(
      DEFAULT_CATEGORIES.map((c) => ({
        name: c.name,
        trip_id: trip.id,
        color: c.color,
        icon: c.icon,
        member_ids: [user.id],
        member_user_ids,
      }))
    );

    return Response.json({ ok: true, trip });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}