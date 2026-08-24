import React, { useMemo, useState } from "react";
import { TrendingUp, TrendingDown, ArrowRight, CheckCircle2, RotateCcw, AlertTriangle, Loader2, Pencil } from "lucide-react";
import { calculateSplits } from "@/lib/splitCalculator";
import { memberBalanceColor, transactionAmountColor } from "@/lib/statusColors";
import MemberAvatar from "@/components/trips/MemberAvatar";
import SettleButton from "@/components/expenses/SettleButton";
import BalanceImageExport from "@/components/splits/BalanceImageExport";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";

const METHOD_OPTIONS = [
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

export default function SplitSummary({ trip, expenses, members, subgroups, isAdmin, isCoAdmin, currentUserId, onMethodChange, onSettle, readOnly, onEditExpense }) {
  const method = trip.split_method || "equal";
  const canChooseMethod = isAdmin || isCoAdmin;
  const sym = trip.currency_symbol || "$";
  const { toast } = useToast();
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const result = useMemo(
    () => calculateSplits(expenses, members, method, subgroups),
    [expenses, members, method, subgroups]
  );

  const ghostMembers = useMemo(
    () => members.filter((m) => m.status === "ghost"),
    [members]
  );
  const flaggedExpenses = useMemo(
    () => expenses.filter((e) => e.needs_review),
    [expenses]
  );

  const handleReset = async () => {
    setResetting(true);
    try {
      const res = await base44.functions.invoke("resetTripSplits", { trip_id: trip.id });
      if (res.status >= 400) throw new Error(res.data?.error || "Failed");
      const d = res.data || {};
      toast({
        title: "Splits reset",
        description: `${d.ghostsDeleted || 0} removed member${(d.ghostsDeleted || 0) === 1 ? "" : "s"} purged${
          d.expensesFlagged ? ` · ${d.expensesFlagged} expense${d.expensesFlagged === 1 ? "" : "s"} flagged for review` : ""
        }.`,
      });
      setResetOpen(false);
      if (onSettle) await onSettle();
    } catch (e) {
      console.error(e);
      toast({ title: "Could not reset splits", description: e.message, variant: "destructive" });
    }
    setResetting(false);
  };

  return (
    <div className="space-y-5">
      {/* Header with persistent Reset button */}
      <div className="flex items-center justify-between">
        <h2 className="font-bold text-foreground text-lg">Settlements</h2>
        {isAdmin && !readOnly && (
          <button
            type="button"
            onClick={() => setResetOpen(true)}
            className="flex items-center gap-1.5 h-9 px-3 rounded-lg border border-border bg-card text-foreground text-sm font-medium hover:bg-secondary/60 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Splits
          </button>
        )}
      </div>

      {/* Needs review banner */}
      {flaggedExpenses.length > 0 && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 dark:bg-amber-900/20 dark:border-amber-800">
          <div className="flex items-center gap-2 mb-1">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <h3 className="font-bold text-amber-800 dark:text-amber-300 text-sm">
              {flaggedExpenses.length} expense{flaggedExpenses.length === 1 ? "" : "s"} need review
            </h3>
          </div>
          <p className="text-xs text-amber-700 dark:text-amber-400 mb-2">
            These expenses referenced a removed member. Their share was redistributed — please verify the payer and participants.
          </p>
          <div className="space-y-1.5">
            {flaggedExpenses.map((e) => (
              <button
                key={e.id}
                type="button"
                onClick={() => onEditExpense?.(e)}
                className="w-full flex items-center gap-2 p-2 rounded-lg bg-card border border-amber-200 dark:border-amber-800 hover:bg-amber-50 dark:hover:bg-amber-900/30 transition-colors text-left"
              >
                <Pencil className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                <span className="flex-1 min-w-0 text-sm font-medium text-foreground truncate">
                  {e.description}
                </span>
                <span className="text-sm font-bold text-foreground shrink-0">
                  {sym}{(e.amount || 0).toFixed(2)}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Ghost members warning (conditional — disappears once purged) */}
      {ghostMembers.length > 0 && isAdmin && !readOnly && (
        <div className="p-4 rounded-xl bg-foreground/5 border border-foreground/15">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-foreground/10 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4 text-foreground" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-foreground text-sm">
                {ghostMembers.length} removed member{ghostMembers.length === 1 ? "" : "s"} affecting splits
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Reset to redistribute their shares among remaining members and purge their records.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Method selector — admins & co-admins only */}
      {canChooseMethod && !readOnly && (
      <div>
        <h3 className="font-bold text-foreground mb-2">Split Method</h3>
        <div className="space-y-2">
          {METHOD_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onMethodChange(opt.value)}
              className={`w-full text-left p-3 rounded-xl border-2 transition-all ${
                method === opt.value
                  ? "border-primary bg-primary/5"
                  : "border-border bg-card hover:border-primary/40"
              }`}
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
      </div>
      )}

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
            const isMe = pm.member.user_id === currentUserId;
            const balColor = memberBalanceColor(pm.balance, isMe);
            return (
            <div
              key={pm.member.user_id}
              className={`flex items-center gap-3 p-3 rounded-xl bg-card border ${isMe ? "border-primary/40 bg-primary/5" : "border-border"}`}
            >
              <MemberAvatar name={pm.member.user_name} avatarUrl={pm.member.avatar_url} className="w-9 h-9" textClassName="text-sm" />
              <div className="flex-1 min-w-0">
                <p className="font-medium text-foreground truncate">
                  {pm.member.user_name}{isMe ? " (you)" : ""}
                </p>
                <p className="text-xs text-muted-foreground">
                  Paid {sym}{pm.paid.toFixed(2)} · Owes {sym}{pm.owes.toFixed(2)}
                </p>
              </div>
              <div className="text-right shrink-0">
                {pm.balance > 0.01 ? (
                  <span className={`flex items-center gap-1 font-semibold text-sm ${balColor}`}>
                    <TrendingUp className="w-3.5 h-3.5" />
                    +{sym}{pm.balance.toFixed(2)}
                  </span>
                ) : pm.balance < -0.01 ? (
                  <span className={`flex items-center gap-1 font-semibold text-sm ${balColor}`}>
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
                  <span className={`ml-auto font-bold ${transactionAmountColor(currentUserId, t.from.user_id, t.to.user_id)}`}>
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

      {/* Reset confirmation */}
      <AlertDialog open={resetOpen} onOpenChange={setResetOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset splits & purge removed members?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                <p>
                  This will redistribute each removed member's share equally among the remaining participants on every affected expense, flag those expenses for your review, and permanently delete the removed member records.
                </p>
                <div className="rounded-lg bg-secondary/60 p-2.5">
                  <p className="text-xs font-semibold text-foreground mb-1">
                    {ghostMembers.length} removed member{ghostMembers.length === 1 ? "" : "s"}:
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {ghostMembers.map((g) => g.user_name || "Removed member").join(", ")}
                  </p>
                </div>
                <p className="text-xs text-muted-foreground">
                  If a removed member was the sole payer on any expense, you'll be asked to assign a new payer before that expense can be saved.
                </p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={resetting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={resetting}
              onClick={(e) => { e.preventDefault(); handleReset(); }}
              className="gap-2"
            >
              {resetting ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}
              {resetting ? "Resetting…" : "Reset & Purge"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}