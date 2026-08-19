import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { syncTripMembership } from '../../shared/membershipSync.ts';

// Workflow-facing: recomputes Trip.member_user_ids from current TripMember rows
// and propagates it to every child entity of the trip. Triggered by the
// TripMember entity-trigger workflow on real membership changes.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await req.json().catch(() => ({}));
    const tripId = body?.trip_id;
    if (!tripId) return Response.json({ error: 'trip_id required' }, { status: 400 });
    const sr = base44.asServiceRole;
    const member_user_ids = await syncTripMembership(sr, tripId);
    return Response.json({ ok: true, member_user_ids });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}