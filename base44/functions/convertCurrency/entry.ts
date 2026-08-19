import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await req.json().catch(() => ({}));
    const amount = Number(body?.amount);
    const from = String(body?.from || '').toUpperCase();
    const to = String(body?.to || '').toUpperCase();
    if (!Number.isFinite(amount) || !from || !to) {
      return Response.json({ error: 'Invalid amount, from, or to' }, { status: 400 });
    }
    if (from === to) {
      return Response.json({ from, to, rate: 1, converted: round2(amount) });
    }
    const res = await fetch(`https://open.er-api.com/v6/latest/${from}`);
    if (!res.ok) {
      return Response.json({ error: 'Exchange rate service unavailable' }, { status: 502 });
    }
    const data = await res.json();
    const rate = data?.rates?.[to];
    if (!rate) {
      return Response.json({ error: `No rate from ${from} to ${to}` }, { status: 400 });
    }
    return Response.json({ from, to, rate, converted: round2(amount * rate) });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}

function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}