import React, { useState } from "react";
import { Plus, X, ChevronDown } from "lucide-react";
import MemberAvatar from "@/components/trips/MemberAvatar";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";

export default function PayerPanel({
  members,
  payers,
  onPayersChange,
  totalPaid,
  currencySymbol,
  onAddGuest,
}) {
  const sym = currencySymbol || "$";
  const [guestName, setGuestName] = useState("");
  const payerIds = Object.keys(payers);

  const addGuest = () => {
    const name = guestName.trim();
    if (!name || !onAddGuest) return;
    const m = onAddGuest(name);
    if (m) onPayersChange({ ...payers, [m.user_id]: 0 });
    setGuestName("");
  };
  const sumPaid = payerIds.reduce((s, id) => s + (Number(payers[id]) || 0), 0);
  const remaining = round2((totalPaid || 0) - sumPaid);
  const balanced = Math.abs(remaining) < 0.01;

  const addPayer = (uid) => {
    if (!uid || payers[uid]) return;
    onPayersChange({ ...payers, [uid]: 0 });
  };

  const availableMembers = members.filter((m) => !payers[m.user_id]);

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
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              disabled={availableMembers.length === 0}
              className="text-sm text-primary font-medium flex items-center gap-1 hover:underline disabled:opacity-40"
            >
              <Plus className="w-3.5 h-3.5" /> Add payer
              <ChevronDown className="w-3 h-3" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="min-w-[14rem]">
            {availableMembers.map((m) => (
              <DropdownMenuItem
                key={m.user_id}
                onSelect={() => addPayer(m.user_id)}
                className="gap-2"
              >
                <MemberAvatar
                  name={m.user_name || "?"}
                  avatarUrl={m.avatar_url}
                  className="w-6 h-6"
                  textClassName="text-[10px]"
                />
                <span className="flex-1 truncate text-sm">{m.user_name || "Unknown"}</span>
                {m.status === "guest" && (
                  <span className="text-[10px] text-muted-foreground bg-secondary px-1.5 py-0.5 rounded">
                    Guest
                  </span>
                )}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <span
          className={`text-xs font-medium ${
            balanced ? "text-green-600" : "text-amber-600"
          }`}
        >
          {sym}{sumPaid.toFixed(2)} / {sym}{(totalPaid || 0).toFixed(2)}
        </span>
      </div>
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
    </div>
  );
}

function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}