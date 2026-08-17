import React from "react";
import MemberAvatar from "@/components/trips/MemberAvatar";

// LineItemEditor: assign each receipt line item to one or more participants.
// Calls onExactAmountsChange with per-participant totals (drives the 'exact' split).
export default function LineItemEditor({
  lineItems,
  onLineItemsChange,
  members,
  splitBetween,
  currencySymbol,
}) {
  const sym = currencySymbol || "$";
  if (!lineItems || lineItems.length === 0) return null;

  const toggleAssign = (idx, uid) => {
    const next = lineItems.map((li, i) => {
      if (i !== idx) return li;
      const set = new Set(li.assigned_to || []);
      if (set.has(uid)) set.delete(uid);
      else set.add(uid);
      return { ...li, assigned_to: Array.from(set) };
    });
    onLineItemsChange(next);
    recompute(next);
  };

  const recompute = (items) => {
    const totals = {};
    items.forEach((li) => {
      const assignees = (li.assigned_to || []).filter((u) =>
        splitBetween.includes(u)
      );
      if (assignees.length === 0) return;
      const per = (li.amount || 0) / assignees.length;
      assignees.forEach((uid) => {
        totals[uid] = (totals[uid] || 0) + per;
      });
    });
    // round
    Object.keys(totals).forEach((k) => {
      totals[k] = Math.round((totals[k] + Number.EPSILON) * 100) / 100;
    });
    onLineItemsChange(items, totals);
  };

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">
        Assign each line item to who shared it. Totals feed the Exact split.
      </p>
      {lineItems.map((li, idx) => (
        <div key={idx} className="p-3 rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-foreground truncate flex-1">
              {li.description || `Item ${idx + 1}`}
            </span>
            <span className="text-sm font-bold text-foreground">
              {sym}{(li.amount || 0).toFixed(2)}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {members
              .filter((m) => splitBetween.includes(m.user_id))
              .map((m) => {
                const on = (li.assigned_to || []).includes(m.user_id);
                return (
                  <button
                    key={m.user_id}
                    type="button"
                    onClick={() => toggleAssign(idx, m.user_id)}
                    className={`flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                      on
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-card text-muted-foreground border-border"
                    }`}
                  >
                    <MemberAvatar
                      name={m.user_name}
                      avatarUrl={m.avatar_url}
                      className="w-5 h-5"
                      textClassName="text-[9px]"
                    />
                    {m.user_name.split(" ")[0]}
                  </button>
                );
              })}
          </div>
        </div>
      ))}
    </div>
  );
}