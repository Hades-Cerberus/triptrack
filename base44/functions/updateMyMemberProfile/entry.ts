import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

// Lets a signed-in member update only their own upi_vpa, avatar_url, and
// display name across ALL their TripMember rows, and keeps the denormalized
// paid_by_name / paid_by_avatar_url on their expenses in sync. No role or
// status changes are accepted. Service-role writes bypass the locked
// TripMember.update RLS.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await req.json().catch(() => ({}));
    const patch = {};
    if (typeof body?.upi_vpa === 'string') patch.upi_vpa = body.upi_vpa.trim() || null;
    if (typeof body?.avatar_url === 'string') patch.avatar_url = body.avatar_url || null;
    if (typeof body?.user_name === 'string') patch.user_name = body.user_name.trim();
    if (Object.keys(patch).length === 0) return Response.json({ error: 'No updatable fields' }, { status: 400 });

    const sr = base44.asServiceRole;
    await sr.entities.TripMember.updateMany({ user_id: user.id }, { $set: patch });

    const expPatch = {};
    if (patch.user_name !== undefined) expPatch.paid_by_name = patch.user_name;
    if (patch.avatar_url !== undefined) expPatch.paid_by_avatar_url = patch.avatar_url;
    if (Object.keys(expPatch).length > 0) {
      await sr.entities.Expense.updateMany({ paid_by: user.id }, { $set: expPatch });
    }
    return Response.json({ ok: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}