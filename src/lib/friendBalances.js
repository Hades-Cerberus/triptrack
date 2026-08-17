// Pairwise balance computation across trips + IOUs.
// Returns, for the current user, a map of friendId -> net (positive = friend owes you).
import {
  getAmountPaid,
  getExpenseParticipants,
  getOweMap,
  getPayerMap,
  isActive,
} from "@/lib/splitCalculator";

function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

// Compute pairwise net balances for one trip from the current user's perspective.
function tripPairwiseNet(currentUser, expenses, members, subgroups) {
  const net = {};
  const allMemberIds = members
    .filter((m) => m.user_id && (!m.status || m.status === "claimed"))
    .map((m) => m.user_id);

  expenses.filter(isActive).forEach((e) => {
    const participants = getExpenseParticipants(e, subgroups, allMemberIds);
    const payerMap = getPayerMap(e);
    const totalPaid = Object.values(payerMap).reduce((s, a) => s + a, 0);
    if (totalPaid <= 0.01) return;
    const oweMap = getOweMap(e, participants);

    participants.forEach((uid) => {
      const debt = oweMap[uid] || 0;
      if (debt <= 0) return;
      Object.entries(payerMap).forEach(([payerId, pAmt]) => {
        if (uid === payerId) return;
        const owedToPayer = debt * (pAmt / totalPaid);
        if (payerId === currentUser.id) {
          net[uid] = (net[uid] || 0) + owedToPayer; // friend owes me
        } else if (uid === currentUser.id) {
          net[payerId] = (net[payerId] || 0) - owedToPayer; // I owe friend
        }
      });
    });
  });

  return net;
}

// Aggregate across all trips + IOUs. trips: [{trip, members, expenses, subgroups}]
// Returns: { friends: [{user_id, name, avatar_url, net, trips}], nonApp: [{name, net}] }
export function computeFriendBalances(currentUser, tripsData, ious) {
  const agg = {}; // friendId -> { net, name, avatar_url, tripCount }
  const nonApp = {}; // name -> net

  tripsData.forEach(({ members, expenses, subgroups }) => {
    const net = tripPairwiseNet(currentUser, expenses, members, subgroups);
    Object.entries(net).forEach(([fid, val]) => {
      if (Math.abs(val) < 0.01) return;
      if (!agg[fid]) {
        const m = members.find((mm) => mm.user_id === fid);
        agg[fid] = {
          user_id: fid,
          name: m?.user_name || "Friend",
          avatar_url: m?.avatar_url || "",
          net: 0,
          tripCount: 0,
        };
      }
      agg[fid].net = round2(agg[fid].net + val);
      agg[fid].tripCount += 1;
    });
  });

  // IOUs
  (ious || []).forEach((iou) => {
    if (iou.status === "settled") return;
    const amt = iou.amount || 0;
    if (iou.from_user_id === currentUser.id) {
      // I owe `to` -> they are owed by me => negative for them
      const fid = iou.to_user_id;
      if (fid) {
        if (!agg[fid]) {
          agg[fid] = {
            user_id: fid,
            name: iou.to_name || "Friend",
            avatar_url: iou.to_avatar_url || "",
            net: 0,
            tripCount: 0,
          };
        }
        agg[fid].net = round2(agg[fid].net - amt);
      } else if (iou.to_name) {
        nonApp[iou.to_name] = round2((nonApp[iou.to_name] || 0) - amt);
      }
    } else if (iou.to_user_id === currentUser.id) {
      // They owe me => positive
      const fid = iou.from_user_id;
      if (fid) {
        if (!agg[fid]) {
          agg[fid] = {
            user_id: fid,
            name: iou.from_name || "Friend",
            avatar_url: "",
            net: 0,
            tripCount: 0,
          };
        }
        agg[fid].net = round2(agg[fid].net + amt);
      } else if (iou.from_name) {
        nonApp[iou.from_name] = round2((nonApp[iou.from_name] || 0) + amt);
      }
    }
  });

  const friends = Object.values(agg)
    .filter((f) => Math.abs(f.net) > 0.01)
    .sort((a, b) => Math.abs(b.net) - Math.abs(a.net));

  const nonAppList = Object.entries(nonApp)
    .filter(([, n]) => Math.abs(n) > 0.01)
    .map(([name, net]) => ({ name, net }))
    .sort((a, b) => Math.abs(b.net) - Math.abs(a.net));

  return { friends, nonApp: nonAppList };
}