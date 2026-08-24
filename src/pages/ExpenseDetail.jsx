import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Pencil,
  Loader2,
  Receipt,
  Clock,
  MessageCircle,
  History,
  Tag,
  Calendar,
  CreditCard,
  Users,
} from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Image } from "@/components/ui/image";
import MemberAvatar from "@/components/trips/MemberAvatar";
import ReadOnlyDemoBanner from "@/components/demo/ReadOnlyDemoBanner";
import LineArtFooter from "@/components/layout/LineArtFooter";
import ExpenseComments from "@/components/expenses/ExpenseComments";
import EditHistoryDialog from "@/components/expenses/EditHistoryDialog";
import { getPaletteStyle } from "@/lib/tripPalettes";
import {
  getAmountPaid,
  getAmountPending,
  isPartiallyPaid,
  getExpenseParticipants,
  getOweMap,
  getPayerMap,
  buildMemberRoster,
} from "@/lib/splitCalculator";

function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export default function ExpenseDetail() {
  const { id, expenseId } = useParams();
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [trip, setTrip] = useState(null);
  const [expense, setExpense] = useState(null);
  const [members, setMembers] = useState([]);
  const [subgroups, setSubgroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showComments, setShowComments] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const me = await base44.auth.me();
        setUser(me);
        const [t, exp, mbs, sgs] = await Promise.all([
          base44.entities.Trip.get(id),
          base44.entities.Expense.get(expenseId),
          base44.entities.TripMember.filter({ trip_id: id }),
          base44.entities.Subgroup.filter({ trip_id: id }),
        ]);
        setTrip(t);
        setExpense(exp);
        setMembers(mbs);
        setSubgroups(sgs);
      } catch (e) {
        console.error(e);
      }
      setLoading(false);
    })();
  }, [id, expenseId]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-4 border-secondary border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  if (!expense) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background gap-4">
        <p className="text-muted-foreground">Expense not found.</p>
        <Button variant="outline" onClick={() => navigate(`/trip/${id}`)}>
          Back to trip
        </Button>
      </div>
    );
  }

  const sym = trip?.currency_symbol || "$";
  const paid = getAmountPaid(expense);
  const pending = getAmountPending(expense);
  const partial = isPartiallyPaid(expense);
  const status = partial ? "partial" : expense.payment_status === "pending" ? "pending" : "paid";
  const statusStyles = {
    paid: "bg-success/10 text-success",
    partial: "bg-primary/10 text-primary",
    pending: "bg-foreground/10 text-foreground",
  };
  const statusLabel = { paid: "Paid", partial: "Partial", pending: "Pending" };

  const participantMembers = buildMemberRoster(members, [expense], subgroups);
  const allMemberIds = participantMembers.map((m) => m.user_id);
  const participants = getExpenseParticipants(expense, subgroups, allMemberIds);
  const oweMap = getOweMap(expense, participants);
  const payerMap = getPayerMap(expense);
  const subgroup = subgroups.find((s) => s.id === expense.subgroup_id);

  const memberBy = (uid) => participantMembers.find((m) => m.user_id === uid);
  const nameFor = (uid) => memberBy(uid)?.user_name || "Unknown participant";
  const avatarFor = (uid) => memberBy(uid)?.avatar_url || null;
  const isGuest = (uid) => memberBy(uid)?.status === "guest";
  const isGhost = (uid) => memberBy(uid)?.status === "ghost";

  const currentMember = members.find((m) => m.user_id === user?.id);
  const isDemo = !!trip?.is_demo;
  const canManage =
    expense.paid_by === user?.id ||
    currentMember?.role === "admin" ||
    currentMember?.role === "co_admin";

  const hasOriginal = expense.original_currency && expense.original_amount != null;
  const splitModeLabel = {
    equal: "Equal split",
    percentage: "By percentage",
    shares: "By shares",
    exact: "Exact amounts",
  }[expense.split_mode || "equal"];

  return (
    <div
      className="min-h-screen bg-background pb-24 relative"
      style={getPaletteStyle(trip?.theme_palette)}
    >
      <header
        className="sticky top-0 z-10 bg-background/80 backdrop-blur-md border-b border-border"
        style={{ paddingTop: "env(safe-area-inset-top)" }}
      >
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center gap-3">
          <button
            onClick={() => navigate(`/trip/${id}`)}
            aria-label="Back to trip"
            className="min-w-[44px] min-h-[44px] p-2 -ml-2 rounded-lg hover:bg-secondary flex items-center justify-center"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="font-bold text-lg text-foreground flex-1 truncate">Expense Details</h1>
          {canManage && !isDemo && (
            <button
              onClick={() => navigate(`/trip/${id}/edit/${expenseId}`)}
              aria-label="Edit expense"
              className="min-w-[44px] min-h-[44px] p-2 rounded-lg text-primary hover:bg-primary/10 flex items-center justify-center"
            >
              <Pencil className="w-5 h-5" />
            </button>
          )}
        </div>
      </header>

      <ReadOnlyDemoBanner visible={isDemo} />

      <main className="max-w-2xl mx-auto px-4 py-5 space-y-5 relative z-10">
        {/* Title + amount */}
        <div className="text-center py-2">
          <span
            className={`inline-block px-3 py-1 rounded-full text-xs font-semibold mb-3 ${statusStyles[status]}`}
          >
            {statusLabel[status]}
          </span>
          <h2 className="font-bold text-2xl text-foreground px-4 break-words">
            {expense.description}
          </h2>
          <div className="flex items-center justify-center gap-1 mt-3">
            <span className="text-2xl font-bold text-muted-foreground">{sym}</span>
            <span className="text-4xl font-bold text-foreground">
              {(expense.amount || 0).toFixed(2)}
            </span>
          </div>
          {hasOriginal && (
            <p className="text-xs text-muted-foreground mt-1">
              Entered as {expense.original_amount.toFixed(2)} {expense.original_currency}
            </p>
          )}
          {expense.tax > 0 && (
            <p className="text-xs text-muted-foreground mt-1">
              incl. {sym}
              {expense.tax.toFixed(2)} tax
            </p>
          )}
          {partial && (
            <div className="mt-2 inline-flex flex-col items-center">
              <p className="text-sm font-medium text-primary">
                {sym}
                {paid.toFixed(2)} paid · {sym}
                {pending.toFixed(2)} pending
              </p>
              {expense.due_date && (
                <p className="text-xs text-muted-foreground mt-0.5">
                  Due {new Date(expense.due_date).toLocaleDateString("en", { month: "short", day: "numeric" })}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Quick facts */}
        <div className="grid grid-cols-2 gap-3">
          <Fact icon={Users} label="Paid by" value={expense.paid_by_name || "—"} />
          <Fact icon={Tag} label="Category" value={subgroup?.name || "—"} />
          <Fact
            icon={Calendar}
            label="Date"
            value={
              expense.date
                ? new Date(expense.date).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" })
                : "—"
            }
          />
          <Fact icon={Receipt} label="Split mode" value={splitModeLabel} />
        </div>

        {/* Receipt */}
        {expense.receipt_url && (
          <div>
            <p className="text-sm font-medium text-foreground mb-2">Receipt</p>
            <div className="rounded-xl overflow-hidden border border-border bg-card">
              <Image
                src={expense.receipt_url}
                alt="Receipt"
                className="w-full max-h-80 object-contain"
                fittingType="fit"
              />
            </div>
          </div>
        )}

        {/* Payers */}
        <div className="rounded-xl bg-card border border-border p-4">
          <p className="text-sm font-medium text-foreground mb-3 flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-muted-foreground" />
            Who paid
          </p>
          <div className="space-y-2">
            {Object.entries(payerMap).map(([uid, amt]) => (
              <div key={uid} className="flex items-center gap-3">
                <MemberAvatar name={nameFor(uid)} avatarUrl={avatarFor(uid)} className="w-8 h-8" textClassName="text-xs" />
                <span className="flex-1 text-sm text-foreground truncate">
                  {nameFor(uid)}
                  {isGuest(uid) && <span className="text-muted-foreground"> (guest)</span>}
                  {isGhost(uid) && <span className="text-muted-foreground"> (removed)</span>}
                  {uid === user?.id && <span className="text-muted-foreground"> (you)</span>}
                </span>
                <span className="text-sm font-semibold text-foreground">
                  {sym}
                  {round2(amt).toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Split breakdown */}
        <div className="rounded-xl bg-card border border-border p-4">
          <p className="text-sm font-medium text-foreground mb-3 flex items-center gap-2">
            <Users className="w-4 h-4 text-muted-foreground" />
            Split between ({participants.length})
          </p>
          <div className="space-y-2">
            {participants.map((uid) => (
              <div key={uid} className="flex items-center gap-3">
                <MemberAvatar name={nameFor(uid)} avatarUrl={avatarFor(uid)} className="w-8 h-8" textClassName="text-xs" />
                <span className="flex-1 text-sm text-foreground truncate">
                  {nameFor(uid)}
                  {isGuest(uid) && <span className="text-muted-foreground"> (guest)</span>}
                  {isGhost(uid) && <span className="text-muted-foreground"> (removed)</span>}
                  {uid === user?.id && <span className="text-muted-foreground"> (you)</span>}
                </span>
                <span className="text-sm font-semibold text-foreground">
                  {sym}
                  {round2(oweMap[uid] || 0).toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Line items */}
        {expense.line_items && expense.line_items.length > 0 && (
          <div className="rounded-xl bg-card border border-border p-4">
            <p className="text-sm font-medium text-foreground mb-3">Receipt items</p>
            <div className="space-y-2">
              {expense.line_items.map((li, i) => (
                <div key={i} className="flex items-start gap-2 text-sm">
                  <span className="flex-1 text-foreground break-words">{li.description || "Item"}</span>
                  <span className="text-muted-foreground shrink-0">{sym}{(li.amount || 0).toFixed(2)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Actions: comments + history */}
        <div className="grid grid-cols-2 gap-3">
          <Button variant="outline" className="h-12 rounded-xl" onClick={() => setShowComments(true)}>
            <MessageCircle className="w-4 h-4" />
            Comments
          </Button>
          <Button variant="outline" className="h-12 rounded-xl" onClick={() => setShowHistory(true)}>
            <History className="w-4 h-4" />
            History
          </Button>
        </div>
      </main>

      <LineArtFooter />

      <ExpenseComments
        open={showComments}
        onClose={() => setShowComments(false)}
        expense={expense}
        user={user}
        readOnly={isDemo}
      />
      <EditHistoryDialog
        open={showHistory}
        onClose={() => setShowHistory(false)}
        expense={expense}
      />
    </div>
  );
}

function Fact({ icon: Icon, label, value }) {
  return (
    <div className="rounded-xl bg-card border border-border p-3">
      <p className="text-xs text-muted-foreground flex items-center gap-1.5 mb-1">
        <Icon className="w-3.5 h-3.5" />
        {label}
      </p>
      <p className="text-sm font-medium text-foreground truncate">{value}</p>
    </div>
  );
}