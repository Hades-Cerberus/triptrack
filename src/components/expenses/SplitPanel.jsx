import React, { useState } from "react";
import { Plus, Check } from "lucide-react";
import MemberAvatar from "@/components/trips/MemberAvatar";
import { Input } from "@/components/ui/input";

const MODES = [
  { value: "equal", label: "Equal" },
  { value: "percentage", label: "%" },
  { value: "shares", label: "Shares" },
  { value: "exact", label: "Exact" },
];

export default function SplitPanel({
  members,
  splitBetween,
  onSplitBetween,
  splitMode,
  onSplitModeChange,
  shares,
  onSharesChange,
  exactAmounts,
  onExactAmountsChange,
  totalAmount,
  currencySymbol,
  onAddGuest,
}) {
  const sym = currencySymbol || "$";
  const [guestName, setGuestName] = useState("");
  const selected = members.filter((m) => splitBetween.includes(m.user_id));

  const addGuest = () => {
    const name = guestName.trim();
    if (!name || !onAddGuest) return;
    const m = onAddGuest(name);
    if (m) onSplitBetween([...splitBetween, m.user_id]);
    setGuestName("");
  };

  const sumPct = selected.reduce((s, m) => s + (shares[m.user_id] || 0), 0);
  const sumExact = selected.reduce((s, m) => s + (exactAmounts[m.user_id] || 0), 0);
  const pctValid = Math.abs(sumPct - 100) < 0.5;
  const exactValid = Math.abs(sumExact - (totalAmount || 0)) < 0.01;

  const setShare = (uid, val) => {
    const n = val === "" ? "" : Math.max(0, Number(val));
    onSharesChange({ ...shares, [uid]: n });
  };
  const setExact = (uid, val) => {
    const n = val === "" ? "" : Math.max(0, Number(val));
    onExactAmountsChange({ ...exactAmounts, [uid]: n });
  };

  const distributeEvenly = () => {
    if (splitMode === "percentage") {
      const each = selected.length ? 100 / selected.length : 0;
      const map = {};
      selected.forEach((m) => (map[m.user_id] = round2(each)));
      onSharesChange(map);
    } else if (splitMode === "exact") {
      const each = selected.length ? (totalAmount || 0) / selected.length : 0;
      const map = {};
      selected.forEach((m) => (map[m.user_id] = round2(each)));
      onExactAmountsChange(map);
    } else if (splitMode === "shares") {
      const map = {};
      selected.forEach((m) => (map[m.user_id] = 1));
      onSharesChange(map);
    }
  };

  return (
    <div className="space-y-3">
      {/* Mode segmented control */}
      <div className="grid grid-cols-4 gap-1 p-1 bg-secondary/60 rounded-xl">
        {MODES.map((m) => (
          <button
            key={m.value}
            type="button"
            onClick={() => onSplitModeChange(m.value)}
            className={`py-2 rounded-lg text-sm font-medium transition-colors ${
              splitMode === m.value
                ? "bg-card text-primary shadow-sm"
                : "text-muted-foreground"
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Participants */}
      <div className="space-y-2">
        {members.map((m) => {
          const checked = splitBetween.includes(m.user_id);
          return (
            <div
              key={m.id}
              className={`flex items-center gap-2 p-2.5 rounded-xl border transition-colors ${
                checked
                  ? "border-primary bg-primary/5"
                  : "border-border bg-card opacity-60"
              }`}
            >
              <button
                type="button"
                onClick={() => onSplitBetween(toggle(splitBetween, m.user_id))}
                className="flex items-center gap-2 flex-1 min-w-0 text-left"
              >
                <div className="relative shrink-0">
                  <MemberAvatar
                    name={m.user_name}
                    avatarUrl={m.avatar_url}
                    className={`w-8 h-8 ${checked ? "" : "opacity-50"}`}
                    textClassName="text-xs"
                  />
                  {checked && (
                    <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-positive border-2 border-card flex items-center justify-center">
                      <Check className="w-2.5 h-2.5 text-positive-foreground" strokeWidth={3} />
                    </span>
                  )}
                </div>
                <span className={`font-medium text-sm truncate ${checked ? "text-foreground" : "text-muted-foreground"}`}>
                  {m.user_name}
                </span>
              </button>
              {checked && splitMode !== "equal" && (
                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-xs text-muted-foreground">
                    {splitMode === "percentage" ? "%" : splitMode === "shares" ? "×" : sym}
                  </span>
                  <Input
                    type="number"
                    inputMode="decimal"
                    step={splitMode === "shares" ? "1" : "0.01"}
                    value={
                      splitMode === "exact"
                        ? exactAmounts[m.user_id] ?? ""
                        : shares[m.user_id] ?? ""
                    }
                    onChange={(e) =>
                      splitMode === "exact"
                        ? setExact(m.user_id, e.target.value)
                        : setShare(m.user_id, e.target.value)
                    }
                    className="w-20 h-8 text-sm text-right"
                    placeholder="0"
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Add a friend by name (no sign-up) */}
      {onAddGuest && (
        <div className="flex gap-2">
          <Input
            placeholder="Add a friend by name…"
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addGuest()}
            className="flex-1 h-9"
          />
          <button
            type="button"
            onClick={addGuest}
            disabled={!guestName.trim()}
            className="shrink-0 flex items-center gap-1 px-3 h-9 rounded-lg bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" /> Add
          </button>
        </div>
      )}

      {/* Validation / helper */}
      {splitMode !== "equal" && selected.length > 0 && (
        <div className="flex items-center justify-between text-xs">
          {splitMode === "percentage" ? (
            <span className={pctValid ? "text-green-600" : "text-amber-600"}>
              Total: {sumPct.toFixed(1)}% {pctValid ? "✓" : "(should be 100%)"}
            </span>
          ) : splitMode === "exact" ? (
            <span className={exactValid ? "text-green-600" : "text-amber-600"}>
              Total: {sym}{sumExact.toFixed(2)} / {sym}{(totalAmount || 0).toFixed(2)}{" "}
              {exactValid ? "✓" : "(must match total)"}
            </span>
          ) : (
            <span className="text-muted-foreground">
              {selected.reduce((s, m) => s + (shares[m.user_id] || 0), 0)} shares total
            </span>
          )}
          <button
            type="button"
            onClick={distributeEvenly}
            className="text-primary font-medium hover:underline"
          >
            Split evenly
          </button>
        </div>
      )}
    </div>
  );
}

function toggle(arr, id) {
  return arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id];
}
function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}