import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { getTripIfMember } from '../../shared/membershipSync.ts';

// Classifies an expense title into one of the trip's existing categories.
// Returns { subgroup_id, confidence } — null/low when nothing clearly fits.
// Does NOT create any categories; the caller falls back to "Misc".
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await req.json().catch(() => ({}));
    const tripId = String(body?.trip_id || '');
    const title = String(body?.title || '').trim();
    if (!tripId) return Response.json({ error: 'trip_id required' }, { status: 400 });
    if (!title) return Response.json({ ok: true, subgroup_id: null, confidence: 'low' });

    const sr = base44.asServiceRole;
    const trip = await getTripIfMember(sr, tripId, user.id);
    if (!trip) return Response.json({ error: 'Not a member of this trip' }, { status: 403 });
    if (trip.is_demo) return Response.json({ ok: true, subgroup_id: null, confidence: 'low' });

    const subgroups = await sr.entities.Subgroup.filter({ trip_id: tripId });
    if (!subgroups || subgroups.length === 0) {
      return Response.json({ ok: true, subgroup_id: null, confidence: 'low' });
    }

    const categories = subgroups.map((s) => ({ id: s.id, name: s.name }));
    const prompt =
      'You classify an expense into exactly one existing category for a shared trip expense tracker.\n\n' +
      `Expense title: "${title}"\n\n` +
      'Available categories (id: name):\n' +
      categories.map((c) => `- ${c.id}: ${c.name}`).join('\n') +
      '\n\nPick the single category that best matches what the expense title describes. ' +
      'Only choose a category when the title clearly relates to it (e.g. "dinner" → Food, "uber" → Transport, "hotel" → Lodging). ' +
      'If the title is vague, generic, or does not clearly fit any category, do not guess — return null.\n\n' +
      'Respond as JSON: { "subgroup_id": <id string or null>, "confidence": "high" | "low" }. ' +
      'Use "high" only when the match is obvious; otherwise "low".';

    const result = await sr.integrations.Core.InvokeLLM({
      prompt,
      response_json_schema: {
        type: 'object',
        properties: {
          subgroup_id: { type: ['string', 'null'] },
          confidence: { type: 'string', enum: ['high', 'low'] },
        },
        required: ['subgroup_id', 'confidence'],
      },
    });

    const pick = result && typeof result === 'object' ? result : {};
    const sgId =
      pick.subgroup_id && categories.some((c) => c.id === pick.subgroup_id)
        ? pick.subgroup_id
        : null;
    const confidence = pick.confidence === 'high' ? 'high' : 'low';
    return Response.json({ ok: true, subgroup_id: sgId, confidence });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}