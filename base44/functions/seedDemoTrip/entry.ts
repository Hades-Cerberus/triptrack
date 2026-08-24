import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { syncTripMembership } from '../../shared/membershipSync.ts';

// Idempotent: creates a read-only demo trip for the caller that showcases every
// TripTrack feature (all split modes, multi-payer, receipts, line items,
// comments, edit history, guest + ghost members, partial payments, currency
// conversion, settlements). If a demo trip already exists for the caller it is
// returned untouched. The real user is the trip admin so RLS reads pass;
// fictional members use synthetic user_ids that no one can authenticate as.

const COVER_URL = 'https://media.base44.com/images/public/6a8064a4a02b7bc6455a91a8/eb18b10de_generated_image.png';
const RECEIPT_URL = 'https://media.base44.com/images/public/6a8064a4a02b7bc6455a91a8/977d8f657_generated_image.png';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const sr = base44.asServiceRole;

    // Idempotency: return the caller's existing demo trip if present.
    const demoTrips = await sr.entities.Trip.filter({ is_demo: true });
    const existing = demoTrips.find((t) => (t.member_user_ids || []).includes(user.id));
    if (existing) return Response.json({ ok: true, trip: existing, seeded: false });

    const realId = user.id;
    const realName = user.display_name || user.full_name || user.email;
    const realAvatar = user.avatar_url || null;

    const mayaId = crypto.randomUUID();
    const rohanId = crypto.randomUUID();
    const priyaId = crypto.randomUUID();
    const liamId = crypto.randomUUID();
    const saraId = crypto.randomUUID();
    const tomId = crypto.randomUUID();

    const nameMap = {};
    nameMap[realId] = realName;
    nameMap[mayaId] = 'Maya Chen';
    nameMap[rohanId] = 'Rohan Achrekar';
    nameMap[priyaId] = 'Priya Patel';
    nameMap[liamId] = "Liam O'Brien";
    nameMap[saraId] = 'Sara Kim';
    nameMap[tomId] = 'Tom Reed';

    const member_user_ids = [realId, mayaId, rohanId, priyaId, liamId, saraId, tomId];
    const inviteCode = 'DEMO' + Math.random().toString(36).substring(2, 6).toUpperCase();
    const allActive = [realId, mayaId, rohanId, priyaId, liamId];

    const pn = (uids) => {
      const m = {};
      uids.forEach((u) => { if (nameMap[u]) m[u] = nameMap[u]; });
      return m;
    };

    // --- Trip ---
    const trip = await sr.entities.Trip.create({
      name: 'Bali Adventure ✦ Demo',
      description: 'A showcase trip exploring every TripTrack feature — splits, multi-payer, receipts, comments, settlements and more.',
      destination: 'Bali, Indonesia',
      start_date: '2026-09-15',
      end_date: '2026-09-22',
      currency: 'USD',
      currency_symbol: '$',
      split_method: 'debt_settlement',
      invite_code: inviteCode,
      cover_image_url: COVER_URL,
      theme_palette: 'ocean',
      is_demo: true,
      member_user_ids,
    });

    // --- Members ---
    await sr.entities.TripMember.bulkCreate([
      { trip_id: trip.id, user_id: realId, user_name: realName, avatar_url: realAvatar, role: 'admin', status: 'claimed', member_user_ids },
      { trip_id: trip.id, user_id: mayaId, user_name: 'Maya Chen', role: 'co_admin', status: 'claimed', member_user_ids },
      { trip_id: trip.id, user_id: rohanId, user_name: 'Rohan Achrekar', role: 'member', status: 'claimed', member_user_ids },
      { trip_id: trip.id, user_id: priyaId, user_name: 'Priya Patel', role: 'member', status: 'claimed', member_user_ids },
      { trip_id: trip.id, user_id: liamId, user_name: "Liam O'Brien", role: 'member', status: 'claimed', member_user_ids },
      { trip_id: trip.id, user_id: saraId, user_name: 'Sara Kim', role: 'member', status: 'guest', member_user_ids },
      { trip_id: trip.id, user_id: tomId, user_name: 'Tom Reed', role: 'member', status: 'ghost', member_user_ids },
    ]);

    // --- Subgroups ---
    const createdSgs = await sr.entities.Subgroup.bulkCreate([
      { name: 'Flights', trip_id: trip.id, color: 'blue', icon: 'Plane', member_ids: allActive, member_user_ids },
      { name: 'Stays', trip_id: trip.id, color: 'purple', icon: 'Home', member_ids: allActive, member_user_ids },
      { name: 'Food', trip_id: trip.id, color: 'orange', icon: 'UtensilsCrossed', member_ids: [realId, mayaId, rohanId, priyaId, liamId, saraId], member_user_ids },
      { name: 'Activities', trip_id: trip.id, color: 'green', icon: 'Palmtree', member_ids: allActive, member_user_ids },
    ]);
    const flightsId = createdSgs.find((s) => s.name === 'Flights').id;
    const staysId = createdSgs.find((s) => s.name === 'Stays').id;
    const foodId = createdSgs.find((s) => s.name === 'Food').id;
    const activitiesId = createdSgs.find((s) => s.name === 'Activities').id;

    // --- Expenses (curated to cover every feature) ---
    const expenseDefs = [
      // 1. Multi-payer
      { trip_id: trip.id, subgroup_id: flightsId, amount: 2400, description: 'Flight tickets to Bali', paid_by: mayaId, paid_by_name: 'Maya Chen', paid_by_avatar_url: null, split_between: allActive, split_mode: 'equal', payers: { [mayaId]: 1600, [rohanId]: 800 }, amount_paid: 2400, amount_pending: 0, payment_status: 'paid', date: '2026-09-15', participant_names: pn(allActive), member_user_ids },
      // 2. Shares split (unequal nights)
      { trip_id: trip.id, subgroup_id: staysId, amount: 900, description: 'Shared Airbnb — 3 nights', paid_by: mayaId, paid_by_name: 'Maya Chen', split_between: allActive, split_mode: 'shares', shares: { [realId]: 3, [mayaId]: 3, [rohanId]: 2, [priyaId]: 2, [liamId]: 1 }, amount_paid: 900, amount_pending: 0, payment_status: 'paid', date: '2026-09-15', participant_names: pn(allActive), member_user_ids },
      // 3. Equal split + guest participant + comments
      { trip_id: trip.id, subgroup_id: foodId, amount: 320, description: 'Group dinner at La Trattoria', paid_by: realId, paid_by_name: realName, paid_by_avatar_url: realAvatar, split_between: [realId, mayaId, rohanId, priyaId, liamId, saraId], split_mode: 'equal', amount_paid: 320, amount_pending: 0, payment_status: 'paid', date: '2026-09-16', participant_names: pn([realId, mayaId, rohanId, priyaId, liamId, saraId]), member_user_ids },
      // 4. Percentage split
      { trip_id: trip.id, subgroup_id: activitiesId, amount: 150, description: 'Scooter rentals', paid_by: rohanId, paid_by_name: 'Rohan Achrekar', split_between: allActive, split_mode: 'percentage', shares: { [realId]: 20, [mayaId]: 20, [rohanId]: 30, [priyaId]: 20, [liamId]: 10 }, amount_paid: 150, amount_pending: 0, payment_status: 'paid', date: '2026-09-17', participant_names: pn(allActive), member_user_ids },
      // 5. Exact amounts + line items
      { trip_id: trip.id, subgroup_id: foodId, amount: 180, description: 'Grocery run at FreshMart', paid_by: priyaId, paid_by_name: 'Priya Patel', split_between: allActive, split_mode: 'exact', exact_amounts: { [realId]: 40, [mayaId]: 35, [rohanId]: 45, [priyaId]: 30, [liamId]: 30 }, line_items: [{ description: 'Snacks & drinks', amount: 55, assigned_to: [realId, mayaId] }, { description: 'Breakfast supplies', amount: 45, assigned_to: [rohanId] }, { description: 'Fresh fruits', amount: 40, assigned_to: [realId, priyaId] }, { description: 'BBQ supplies', amount: 40, assigned_to: [liamId, rohanId] }], amount_paid: 180, amount_pending: 0, payment_status: 'paid', date: '2026-09-16', participant_names: pn(allActive), member_user_ids },
      // 6. Receipt photo + currency conversion
      { trip_id: trip.id, subgroup_id: activitiesId, amount: 200, description: 'Surf lesson at Kuta Beach', paid_by: liamId, paid_by_name: "Liam O'Brien", split_between: [realId, mayaId, liamId], split_mode: 'equal', receipt_url: RECEIPT_URL, original_amount: 3200000, original_currency: 'IDR', amount_paid: 200, amount_pending: 0, payment_status: 'paid', date: '2026-09-18', participant_names: pn([realId, mayaId, liamId]), member_user_ids },
      // 7. Line items (beach club)
      { trip_id: trip.id, subgroup_id: activitiesId, amount: 250, description: 'Beach club day passes', paid_by: realId, paid_by_name: realName, paid_by_avatar_url: realAvatar, split_between: [realId, mayaId, rohanId, priyaId], split_mode: 'equal', line_items: [{ description: 'Day passes (4)', amount: 200, assigned_to: [realId, mayaId, rohanId, priyaId] }, { description: 'Towels & lockers', amount: 50, assigned_to: [realId, mayaId, rohanId, priyaId] }], amount_paid: 250, amount_pending: 0, payment_status: 'paid', date: '2026-09-19', participant_names: pn([realId, mayaId, rohanId, priyaId]), member_user_ids },
      // 8. Ghost participant (removed member Tom)
      { trip_id: trip.id, subgroup_id: flightsId, amount: 80, description: 'Airport transfer (with Tom)', paid_by: realId, paid_by_name: realName, paid_by_avatar_url: realAvatar, split_between: [realId, mayaId, tomId], split_mode: 'equal', amount_paid: 80, amount_pending: 0, payment_status: 'paid', date: '2026-09-15', participant_names: pn([realId, mayaId, tomId]), member_user_ids },
      // 9. Partial / pending payment
      { trip_id: trip.id, subgroup_id: activitiesId, amount: 600, description: 'Boat charter — island hopping', paid_by: realId, paid_by_name: realName, paid_by_avatar_url: realAvatar, split_between: allActive, split_mode: 'equal', amount_paid: 200, amount_pending: 400, payment_status: 'partial', due_date: '2026-09-25', date: '2026-09-20', participant_names: pn(allActive), member_user_ids },
    ];
    const createdExps = await sr.entities.Expense.bulkCreate(expenseDefs);
    const dinner = createdExps.find((e) => e.description === 'Group dinner at La Trattoria');
    const airbnb = createdExps.find((e) => e.description === 'Shared Airbnb — 3 nights');

    // --- Comments on the dinner expense ---
    await sr.entities.ExpenseComment.bulkCreate([
      { expense_id: dinner.id, trip_id: trip.id, user_id: mayaId, user_name: 'Maya Chen', avatar_url: null, text: 'The pasta was incredible 🍝', member_user_ids },
      { expense_id: dinner.id, trip_id: trip.id, user_id: rohanId, user_name: 'Rohan Achrekar', avatar_url: null, text: 'Agreed! Next time we try the seafood place down the street.', member_user_ids },
    ]);

    // --- Edit history on the Airbnb (amount corrected from 850 → 900) ---
    await sr.entities.ExpenseEditLog.create({
      expense_id: airbnb.id,
      trip_id: trip.id,
      actor_id: mayaId,
      actor_name: 'Maya Chen',
      action: 'update',
      previous_snapshot: { amount: 850, description: 'Shared Airbnb — 3 nights' },
      new_snapshot: { amount: 900, description: 'Shared Airbnb — 3 nights' },
      member_user_ids,
    });

    await syncTripMembership(sr, trip.id);
    return Response.json({ ok: true, trip, seeded: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}