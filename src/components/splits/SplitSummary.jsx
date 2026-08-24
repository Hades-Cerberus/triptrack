import React, { useMemo } from "react";
import { TrendingUp, TrendingDown, ArrowRight, CheckCircle2 } from "lucide-react";
import { calculateSplits } from "@/lib/splitCalculator";
import MemberAvatar from "@/components/trips/MemberAvatar";
import SettleButton from "@/components/expenses/SettleButton";
import BalanceImageExport from "@/components/splits/BalanceImageExport";

const METHOD_OPTIONS = [
  {
    value: "simple",
    label: "Simple",
    desc: "Each person is responsible for what they personally paid. No redistribution.",
  },
  {
    value: "equal",
    label: "Equal Split",
    desc: "Each expense divided among its subgroup participants. Shows who's above/below their share.",
  },
  {
    value: "debt_settlement",
    label: "Debt Settlement",
    desc: "Subgroup-aware shares, then minimizes the number of transactions to settle up.",
  },
];

export default function SplitSummary({ trip, expenses, members, subgroups, isAdmin, onMethodChange, onSettle, readOnly }) {
  const method = trip.split_method || "equal";
  const sym = trip.currency_symbol || "$";

  const result = useMemo(
    () => calculateSplits(expenses, members, method, subgroups),
    [expenses, members, method, subgroups]
  );

  return (
    <div className="space-y-5">
      {/* Method selector */}
      <div>
        <h3 className="font-bold text-foreground mb-2">Split Method</h3>
        <div className="space-y-2">
          {METHOD_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              disabled={!isAdmin}
              onClick={() => onMethodChange(opt.value)}
              className={`w-full text-left p-3 rounded-xl border-2 transition-all ${
                method === opt.value
                  ? "border-primary bg-primary/5"
                  : "border-border bg-card hover:border-primary/40"
              } ${!isAdmin ? "opacity-70 cursor-default" : ""}`}
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-foreground">{opt.label}</span>
                {method === opt.value && (
                  <CheckCircle2 className="w-4 h-4 text-primary" />
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-1">{opt.desc}</p>
            </button>
          ))}
        </div>
        {!isAdmin && (
          <p className="text-xs text-muted-foreground mt-2">
            Only the group admin can change the split method.
          </p>
        )}
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-2 gap-3">
        <div className="p-4 rounded-xl bg-gradient-to-br from-primary to-accent text-white">
          <p className="text-white/80 text-xs uppercase tracking-wide">Total Spent</p>
          <p className="text-2xl font-bold">
            {sym}
            {result.total.toFixed(2)}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-card border border-border">
          <p className="text-muted-foreground text-xs uppercase tracking-wide">
            {result.share ? "Per Person" : "Members"}
          </p>
          <p className="text-2xl font-bold text-foreground">
            {result.share ? `${sym}${result.share.toFixed(2)}` : result.perMember.length}
          </p>
        </div>
      </div>

      {/* Per-member breakdown */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-bold text-foreground">Member Balances</h3>
          <BalanceImageExport trip={trip} result={result} sym={sym} />
        </div>
        <div className="space-y-2">
          {result.perMember.map((pm) => {
            const isGhost = pm.member.status === "ghost";
            return (
            <div
              key={pm.member.user_id}
              className={`flex items-center gap-3 p-3 rounded-xl bg-card border border-border ${isGhost ? "opacity-60" : ""}`}
            >
              <MemberAvatar name={pm.member.user_name} avatarUrl={pm.member.avatar_url} className={`w-9 h-9 ${isGhost ? "grayscale" : ""}`} textClassName="text-sm" />
              <div className="flex-1 min-w-0">
                <p className="font-medium text-foreground truncate flex items-center gap-1.5">
                  {pm.member.user_name}
                  {isGhost && (
                    <span className="text-[10px] font-medium text-muted-foreground bg-muted px-1.5 py-0.5 rounded-full">Removed</span>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">
                  Paid {sym}{pm.paid.toFixed(2)} · Owes {sym}{pm.owes.toFixed(2)}
                </p>
              </div>
              <div className="text-right shrink-0">
                {pm.balance > 0.01 ? (
                  <span className="flex items-center gap-1 text-success font-semibold text-sm">
                    <TrendingUp className="w-3.5 h-3.5" />
                    +{sym}{pm.balance.toFixed(2)}
                  </span>
                ) : pm.balance < -0.01 ? (
                  <span className="flex items-center gap-1 text-foreground font-semibold text-sm">
                    <TrendingDown className="w-3.5 h-3.5" />
                    {sym}{pm.balance.toFixed(2)}
                  </span>
                ) : (
                  <span className="text-muted-foreground text-sm font-medium">
                    Settled
                  </span>
                )}
              </div>
            </div>
            );
          })}
        </div>
      </div>

      {/* Upcoming / pending */}
      {result.pendingTotal > 0.01 && (
        <div>
          <h3 className="font-bold text-foreground mb-2">Upcoming / Pending</h3>
          <div className="p-4 rounded-xl bg-foreground/5 border border-foreground/15">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-foreground font-medium">
                Total still to pay
              </span>
              <span className="font-bold text-foreground">
                {sym}
                {result.pendingTotal.toFixed(2)}
              </span>
            </div>
            <div className="space-y-1">
              {result.perMember
                .filter((pm) => pm.pending > 0.01)
                .map((pm) => (
                  <div
                    key={pm.member.user_id}
                    className="flex items-center justify-between text-sm"
                  >
                    <span className="text-foreground">{pm.member.user_name}</span>
                    <span className="text-foreground font-medium">
                      {sym}
                      {pm.pending.toFixed(2)}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Settlement transactions */}
      {result.transactions && result.transactions.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-bold text-foreground">Settlement Plan</h3>
            <BalanceImageExport trip={trip} result={result} sym={sym} />
          </div>
          <div className="space-y-2">
            {result.transactions.map((t, i) => (
              <div
                key={i}
                className="flex flex-col gap-2 p-3 rounded-xl bg-accent/10 border border-accent/20"
              >
                <div className="flex items-center gap-2">
                  <MemberAvatar name={t.from.user_name} avatarUrl={t.from.avatar_url} className="w-6 h-6" textClassName="text-[10px]" />
                  <span className="font-medium text-foreground text-sm">
                    {t.from.user_name}
                  </span>
                  <ArrowRight className="w-4 h-4 text-accent" />
                  <MemberAvatar name={t.to.user_name} avatarUrl={t.to.avatar_url} className="w-6 h-6" textClassName="text-[10px]" />
                  <span className="font-medium text-foreground text-sm">
                    {t.to.user_name}
                  </span>
                  <span className="ml-auto font-bold text-accent">
                    {sym}{t.amount.toFixed(2)}
                  </span>
                </div>
                {!readOnly && (
                <div className="flex justify-end">
                  <SettleButton
                    from={t.from}
                    to={t.to}
                    amount={t.amount}
                    currencySymbol={sym}
                    creditorVpa={t.to.upi_vpa}
                    onSettled={onSettle}
                  />
                </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}