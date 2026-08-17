import React, { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  ArrowLeft,
  Plus,
  Tag,
  Users,
  PieChart,
  Download,
  Share2,
  Settings,
  MapPin,
  Calendar,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import ExpenseItem from "@/components/expenses/ExpenseItem";
import SubgroupManager from "@/components/trips/SubgroupManager";
import MemberManager from "@/components/trips/MemberManager";
import { Image } from "@/components/ui/image";
import {
  getAmountPaid,
  getAmountPending,
  isPartiallyPaid,
} from "@/lib/splitCalculator";
import SplitSummary from "@/components/splits/SplitSummary";
import ExportDialog from "@/components/export/ExportDialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import LineArtFooter from "@/components/layout/LineArtFooter";
import PalettePicker from "@/components/trips/PalettePicker";
import { getPaletteStyle } from "@/lib/tripPalettes";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { useExpenseSync } from "@/hooks/useExpenseSync";
import PendingSyncBanner from "@/components/expenses/PendingSyncBanner";
import PendingExpenseCard from "@/components/expenses/PendingExpenseCard";
import EditHistoryDialog from "@/components/expenses/EditHistoryDialog";
import ExpenseComments from "@/components/expenses/ExpenseComments";
import { useToast } from "@/components/ui/use-toast";
import { isActive } from "@/lib/splitCalculator";

const TABS = [
  { id: "expenses", label: "Expenses", icon: Tag },
  { id: "subgroups", label: "Categories", icon: Settings },
  { id: "members", label: "Members", icon: Users },
  { id: "splits", label: "Splits", icon: PieChart },
];

export default function TripDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [trip, setTrip] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [subgroups, setSubgroups] = useState([]);
  const [members, setMembers] = useState([]);
  const [user, setUser] = useState(null);
  const [currentMember, setCurrentMember] = useState(null);
  const [tab, setTab] = useState("expenses");
  const [showExport, setShowExport] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [loading, setLoading] = useState(true);
  const [historyExpense, setHistoryExpense] = useState(null);
  const [commentsExpense, setCommentsExpense] = useState(null);
  const [regenerating, setRegenerating] = useState(false);
  const sync = useExpenseSync();
  const { toast } = useToast();

  const loadData = useCallback(async () => {
    try {
      const me = await base44.auth.me();
      setUser(me);
      const t = await base44.entities.Trip.get(id);
      setTrip(t);
      const [mbs, exps, sgs] = await Promise.all([
        base44.entities.TripMember.filter({ trip_id: id }),
        base44.entities.Expense.filter({ trip_id: id }, "-date"),
        base44.entities.Subgroup.filter({ trip_id: id }),
      ]);
      setMembers(mbs);
      setExpenses(exps.filter(isActive));
      setSubgroups(sgs);
      setCurrentMember(mbs.find((m) => m.user_id === me.id));
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const { pull, refreshing, onTouchStart, onTouchMove, onTouchEnd } =
    usePullToRefresh(loadData);

  const isAdmin = currentMember?.role === "admin";
  const canManage =
    currentMember?.role === "admin" || currentMember?.role === "co_admin";
  const sym = trip?.currency_symbol || "$";

  const updateExpenseOptimistic = (expId, patch) => {
    setExpenses((prev) =>
      prev.map((e) => (e.id === expId ? { ...e, ...patch } : e))
    );
  };

  const canManageExpense = (e) =>
    !!user && (e.paid_by === user.id || currentMember?.role === "admin" || currentMember?.role === "co_admin");

  const handleDeleteExpense = async (exp) => {
    const snapshot = expenses;
    setExpenses((prev) => prev.filter((e) => e.id !== exp.id));
    try {
      const res = await base44.functions.invoke("deleteExpense", { expense_id: exp.id });
      if (res.status >= 400) throw new Error(res.data?.error || "Failed");
      toast({ title: "Expense deleted" });
    } catch (e) {
      console.error(e);
      setExpenses(snapshot);
      toast({ title: "Could not delete expense", variant: "destructive" });
    }
  };

  const handleMethodChange = async (method) => {
    if (!canManage) return;
    try {
      const updated = await base44.entities.Trip.update(trip.id, { split_method: method });
      setTrip(updated);
    } catch (e) {
      console.error(e);
    }
  };

  const handlePaletteChange = async (palette) => {
    try {
      const updated = await base44.entities.Trip.update(trip.id, { theme_palette: palette });
      setTrip(updated);
    } catch (e) {
      console.error(e);
    }
  };

  const handleShare = async () => {
    setShowShare(true);
  };

  const handleCopyShareLink = async () => {
    const url = `${window.location.origin}/share?code=${trip.invite_code}`;
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: "Read-only share link copied" });
    } catch {
      toast({ title: "Copy failed", variant: "destructive" });
    }
  };

  const handleRegenerateCode = async () => {
    if (!canManage) return;
    if (!window.confirm("Generate a new invite code? Old share and join links will stop working.")) return;
    setRegenerating(true);
    try {
      const newCode = Math.random().toString(36).substring(2, 8).toUpperCase();
      const updated = await base44.entities.Trip.update(trip.id, { invite_code: newCode });
      setTrip(updated);
      toast({ title: "Invite code regenerated" });
    } catch (e) {
      console.error(e);
      toast({ title: "Could not regenerate", variant: "destructive" });
    }
    setRegenerating(false);
  };

  const getSubgroupName = (sgId) => subgroups.find((sg) => sg.id === sgId)?.name;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-4 border-secondary border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  if (!trip) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background gap-4">
        <p className="text-muted-foreground">Trip not found.</p>
        <Link to="/">
          <Button variant="outline">Go Home</Button>
        </Link>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen bg-background pb-20 relative"
      style={getPaletteStyle(trip?.theme_palette)}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
    >
      {/* Pull-to-refresh indicator */}
      <div
        className="flex items-center justify-center overflow-hidden relative z-10"
        style={{ height: refreshing ? 48 : pull }}
      >
        {(refreshing || pull > 10) && (
          <Loader2 className="w-5 h-5 text-primary animate-spin" />
        )}
      </div>
      {/* Embedded trip background */}
      {trip.background_image_url && (
        <div className="fixed inset-0 z-0 pointer-events-none">
          <Image
            src={trip.background_image_url}
            alt=""
            className="w-full h-full object-cover"
            fittingType="fill"
          />
          <div className="absolute inset-0 bg-background/85" />
        </div>
      )}
      {/* Header */}
      <header
        className="sticky top-0 z-10 bg-background/80 backdrop-blur-md border-b border-border"
        style={{ paddingTop: "env(safe-area-inset-top)" }}
      >
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center gap-3">
          <button
            onClick={() => navigate("/")}
            aria-label="Back to home"
            className="min-w-[44px] min-h-[44px] p-2 -ml-2 rounded-lg hover:bg-secondary flex items-center justify-center"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="font-bold text-lg text-foreground truncate">{trip.name}</h1>
            {trip.destination && (
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <MapPin className="w-3 h-3" />
                {trip.destination}
              </p>
            )}
          </div>
          <button
            onClick={handleShare}
            aria-label="Share trip"
            className="min-w-[44px] min-h-[44px] p-2 rounded-lg text-muted-foreground hover:bg-secondary flex items-center justify-center"
          >
            <Share2 className="w-5 h-5" />
          </button>
          <button
            onClick={() => setShowExport(true)}
            aria-label="Export trip report"
            className="min-w-[44px] min-h-[44px] p-2 rounded-lg text-muted-foreground hover:bg-secondary flex items-center justify-center"
          >
            <Download className="w-5 h-5" />
          </button>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-4 relative z-10">
        {/* Total banner */}
        <div className="mb-4 rounded-2xl overflow-hidden relative">
          <div className="absolute inset-0">
            {trip.background_image_url ? (
              <Image
                src={trip.background_image_url}
                alt=""
                className="w-full h-full object-cover"
                fittingType="fill"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-primary to-accent" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-black/30" />
          </div>
          <div className="relative p-5 text-white">
            <p className="text-white/80 text-xs uppercase tracking-wide">Paid So Far</p>
            <p className="text-3xl font-bold">
              {sym}
              {expenses.reduce((s, e) => s + getAmountPaid(e), 0).toFixed(2)}
            </p>
            {expenses.reduce((s, e) => s + getAmountPending(e), 0) > 0.01 && (
              <p className="text-sm text-amber-300 font-medium mt-1">
                {sym}
                {expenses.reduce((s, e) => s + getAmountPending(e), 0).toFixed(2)} pending
              </p>
            )}
            <div className="flex items-center gap-4 mt-2 text-sm text-white/90">
              <span className="flex items-center gap-1">
                <Users className="w-3.5 h-3.5" />
                {members.filter((m) => !m.status || m.status === "claimed").length} members
              </span>
              <span className="flex items-center gap-1">
                <Tag className="w-3.5 h-3.5" />
                {expenses.length} expenses
              </span>
              {trip.start_date && (
                <span className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  {new Date(trip.start_date).toLocaleDateString("en", { month: "short", day: "numeric" })}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mb-4 overflow-x-auto pb-1">
          {TABS.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-colors ${
                  tab === t.id
                    ? "bg-primary text-primary-foreground"
                    : "bg-card text-muted-foreground border border-border"
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Tab content */}
        {tab === "expenses" && (
          <div className="space-y-4">
            <PendingSyncBanner
              count={sync.pendingCreates.length + sync.queue.length}
              processing={sync.processing}
              onRetry={sync.retry}
            />
            {sync.pendingCreates.length > 0 && (
              <div className="space-y-2">
                {sync.pendingCreates.map((p) => (
                  <PendingExpenseCard key={p._pendingId} data={p.data} sym={sym} />
                ))}
              </div>
            )}
            {expenses.length === 0 && sync.pendingCreates.length === 0 ? (
              <div className="text-center py-12 rounded-2xl border-2 border-dashed border-border">
                <Tag className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                <p className="text-muted-foreground font-medium">No expenses yet</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Tap the + button to add your first expense.
                </p>
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  {expenses
                    .filter((e) => !isPartiallyPaid(e))
                    .map((e) => (
                      <ExpenseItem
                        key={e.id}
                        expense={e}
                        currencySymbol={sym}
                        subgroupName={getSubgroupName(e.subgroup_id)}
                        currentUserId={user?.id}
                        canManage={canManageExpense(e)}
                        onEdit={(exp) =>
                          navigate(`/trip/${id}/edit/${exp.id}`)
                        }
                        onDelete={handleDeleteExpense}
                        onChanged={loadData}
                        onOptimisticUpdate={updateExpenseOptimistic}
                        onShowHistory={(exp) => setHistoryExpense(exp)}
                        onShowComments={(exp) => setCommentsExpense(exp)}
                      />
                    ))}
                </div>
                {expenses.some((e) => isPartiallyPaid(e)) && (
                  <div>
                    <p className="text-sm font-medium text-amber-700 mb-2">
                      Upcoming / Pending
                    </p>
                    <div className="space-y-2">
                      {expenses
                        .filter((e) => isPartiallyPaid(e))
                        .map((e) => (
                          <ExpenseItem
                            key={e.id}
                            expense={e}
                            currencySymbol={sym}
                            subgroupName={getSubgroupName(e.subgroup_id)}
                            currentUserId={user?.id}
                            canManage={canManageExpense(e)}
                            onEdit={(exp) =>
                              navigate(`/trip/${id}/edit/${exp.id}`)
                            }
                            onDelete={handleDeleteExpense}
                            onChanged={loadData}
                            onShowHistory={(exp) => setHistoryExpense(exp)}
                            onShowComments={(exp) => setCommentsExpense(exp)}
                          />
                        ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {tab === "subgroups" && (
          <SubgroupManager
            subgroups={subgroups}
            tripId={id}
            members={members}
            onChanged={loadData}
          />
        )}

        {tab === "members" && (
          <div className="space-y-4">
            <PalettePicker trip={trip} onChange={handlePaletteChange} />
            <div className="p-4 rounded-xl bg-secondary/50 border border-border">
              <p className="text-sm text-muted-foreground">
                Share this invite code with friends so they can join:
              </p>
              <div className="flex items-center gap-2 mt-2">
                <code className="flex-1 px-3 py-2 bg-card rounded-lg font-mono font-bold text-primary text-lg tracking-widest text-center border border-border">
                  {trip.invite_code}
                </code>
                <Button variant="outline" size="sm" aria-label="Share invite code" onClick={() => setShowShare(true)}>
                  <Share2 className="w-4 h-4" />
                </Button>
              </div>
            </div>
            <MemberManager
              tripId={id}
              members={members}
              currentMember={currentMember}
              onChanged={loadData}
              onOptimisticMembers={setMembers}
            />
          </div>
        )}

        {tab === "splits" && (
          <SplitSummary
            trip={trip}
            expenses={expenses}
            members={members}
            subgroups={subgroups}
            isAdmin={canManage}
            onMethodChange={handleMethodChange}
            onSettle={loadData}
          />
        )}
      </main>

      <LineArtFooter />

      {/* Floating add button */}
      <button
        onClick={() => navigate(`/trip/${id}/add`)}
        aria-label="Add expense"
        className="fixed right-6 w-14 h-14 rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 flex items-center justify-center hover:scale-105 transition-transform"
        style={{ bottom: "calc(env(safe-area-inset-bottom) + 5.5rem)" }}
      >
        <Plus className="w-6 h-6" />
      </button>

      <ExportDialog
        open={showExport}
        onClose={() => setShowExport(false)}
        trip={trip}
        expenses={expenses}
        members={members}
        subgroups={subgroups}
      />

      {/* Share dialog */}
      <Dialog open={showShare} onOpenChange={setShowShare}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Share Trip</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="p-3 rounded-lg bg-secondary/60 border border-border">
              <p className="text-xs font-semibold text-foreground mb-1">Join link (full access)</p>
              <p className="text-xs text-muted-foreground mb-2">
                Friends use this to join and add expenses.
              </p>
              <div className="p-2 rounded-lg bg-card break-all text-xs border border-border">
                {window.location.origin}/join?code={trip.invite_code}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-secondary/60 border border-border">
              <p className="text-xs font-semibold text-foreground mb-1">Read-only view link</p>
              <p className="text-xs text-muted-foreground mb-2">
                Anyone with the code can see balances — no account needed.
              </p>
              <div className="p-2 rounded-lg bg-card break-all text-xs border border-border">
                {window.location.origin}/share?code={trip.invite_code}
              </div>
              <Button variant="outline" size="sm" className="w-full mt-2" onClick={handleCopyShareLink}>
                Copy view link
              </Button>
            </div>
            <div className="p-3 rounded-lg bg-secondary text-center">
              <p className="text-xs text-muted-foreground mb-1">Invite Code</p>
              <code className="font-mono font-bold text-primary text-xl tracking-widest">
                {trip.invite_code}
              </code>
            </div>
            {canManage && (
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                disabled={regenerating}
                onClick={handleRegenerateCode}
              >
                {regenerating ? "Regenerating…" : "Regenerate code (revokes old links)"}
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <EditHistoryDialog
        open={!!historyExpense}
        onClose={() => setHistoryExpense(null)}
        expense={historyExpense}
        onChanged={loadData}
      />

      <ExpenseComments
        open={!!commentsExpense}
        onClose={() => setCommentsExpense(null)}
        expense={commentsExpense}
        user={user}
      />
    </div>
  );
}