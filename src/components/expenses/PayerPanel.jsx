import React from "react";
import { Plus, X } from "lucide-react";
import MemberAvatar from "@/components/trips/MemberAvatar";
import { Input } from "@/components/ui/input";

export default function PayerPanel({
  members,
  payers,
  onPayersChange,
  totalPaid,
  currencySymbol,
}) {
  const sym = currencySymbol || "$";
  const payerIds = Object.keys(payers);
  const sumPaid = payerIds.reduce((s, id) => s + (Number(payers[id]) || 0), 0);
  const remaining = round2((totalPaid || 0) - sumPaid);
  const balanced = Math.abs(remaining) < 0.01;

  const addPayer = () => {
    const available = members.find((m) => !payers[m.user_id]);
    if (!available) return;
    onPayersChange({ ...payers, [available.user_id]: 0 });
  };

  const setAmount = (uid, val) => {
    const n = val === "" ? "" : Math.max(0, Number(val));
    onPayersChange({ ...payers, [uid]: n });
  };

  const removePayer = (uid) => {
    const next = { ...payers };
    delete next[uid];
    onPayersChange(next);
  };

  return (
    <div className="space-y-2">
      {payerIds.map((uid) => {
        const m = members.find((mm) => mm.user_id === uid);
        return (
          <div key={uid} className="flex items-center gap-2">
            <MemberAvatar
              name={m?.user_name || "?"}
              avatarUrl={m?.avatar_url}
              className="w-8 h-8"
              textClassName="text-xs"
            />
            <span className="font-medium text-foreground text-sm flex-1 truncate">
              {m?.user_name || "Unknown"}
            </span>
            <span className="text-xs text-muted-foreground">{sym}</span>
            <Input
              type="number"
              inputMode="decimal"
              step="0.01"
              value={payers[uid] ?? ""}
              onChange={(e) => setAmount(uid, e.target.value)}
              className="w-24 h-8 text-sm text-right"
              placeholder="0"
            />
            {payerIds.length > 1 && (
              <button
                type="button"
                onClick={() => removePayer(uid)}
                className="w-8 h-8 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        );
      })}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={addPayer}
          disabled={payerIds.length >= members.length}
          className="text-sm text-primary font-medium flex items-center gap-1 hover:underline disabled:opacity-40"
        >
          <Plus className="w-3.5 h-3.5" /> Add payer
        </button>
        <span
          className={`text-xs font-medium ${
            balanced ? "text-green-600" : "text-amber-600"
          }`}
        >
          {sym}{sumPaid.toFixed(2)} / {sym}{(totalPaid || 0).toFixed(2)}
        </span>
      </div>
    </div>
  );
}

function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}