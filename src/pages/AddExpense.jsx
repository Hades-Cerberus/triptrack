import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Loader2, RefreshCw, Plus, Check, X, Trash2, AlertTriangle, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { base44 } from "@/api/base44Client";
import ReceiptUpload from "@/components/expenses/ReceiptUpload";
import SplitPanel from "@/components/expenses/SplitPanel";
import PayerPanel from "@/components/expenses/PayerPanel";
import LineItemEditor from "@/components/expenses/LineItemEditor";
import CategoryChip from "@/components/trips/CategoryChip";
import MemberAvatar from "@/components/trips/MemberAvatar";
import LineArtFooter from "@/components/layout/LineArtFooter";
import { useToast } from "@/components/ui/use-toast";
import { useExpenseSync } from "@/hooks/useExpenseSync";
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { CURRENCIES, getCurrency } from "@/lib/currencies";
import { DEFAULT_CATEGORIES } from "@/lib/defaultCategories";
import { DEFAULT_SUBGROUP_COLOR } from "@/lib/subgroupColors";
import ExpenseHelperChat from "@/components/expenses/ExpenseHelperChat";
import ReadOnlyDemoBanner from "@/components/demo/ReadOnlyDemoBanner";
import {
  isParticipantMember,
  generateGuestUserId,
} from "@/lib/splitCalculator";

function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

const CARD_CLS = "rounded-2xl bg-card border border-border shadow-sm p-4 space-y-4";

export default function AddExpense() {
  const { id, expenseId } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(expenseId);
  const { createExpense, updateExpense } = useExpenseSync();
  const [user, setUser] = useState(null);
  const [trip, setTrip] = useState(null);
  const [subgroups, setSubgroups] = useState([]);
  const [members, setMembers] = useState([]);
  const [form, setForm] = useState({
    amount: "",
    tax: "",
    isPartial: false,
    amountPaid: "",
    dueDate: "",
    description: "",
    date: new Date().toISOString().slice(0, 10),
    subgroup_id: "",
    receipt_url: "",
    localCurrency: "USD",
  });
  const [splitBetween, setSplitBetween] = useState([]);
  const [splitMode, setSplitMode] = useState("equal");
  const [shares, setShares] = useState({});
  const [exactAmounts, setExactAmounts] = useState({});
  const [payers, setPayers] = useState({});
  const [multiPayer, setMultiPayer] = useState(false);
  const [paidBy, setPaidBy] = useState(null);
  const [lineItems, setLineItems] = useState([]);
  const [saving, setSaving] = useState(false);
  const [autoFilled, setAutoFilled] = useState(false);
  const [showNewCat, setShowNewCat] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [creatingCat, setCreatingCat] = useState(false);
  const [converting, setConverting] = useState(false);
  const [convertedAmount, setConvertedAmount] = useState(null);
  const [convertedTax, setConvertedTax] = useState(null);
  const [existing, setExisting] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [classifying, setClassifying] = useState(false);
  const [aiSuggestedId, setAiSuggestedId] = useState(null);
  const userPickedRef = useRef(false);
  const miscRef = useRef(null);
  const { toast } = useToast();

  const createGuestMember = (name) => {
    const clean = name.trim();
    if (!clean) return null;
    const uid = generateGuestUserId();
    const tempMember = {
      id: `temp_${Date.now()}`,
      trip_id: id,
      user_id: uid,
      user_name: clean,
      role: "member",
      status: "guest",
    };
    setMembers((prev) => [...prev, tempMember]);
    base44.functions
      .invoke("manageTripMember", {
        action: "add_guest",
        trip_id: id,
        name: clean,
        user_id: uid,
      })
      .then((res) => {
        if (res.status >= 400) throw new Error(res.data?.error || "Failed");
        const created = res.data.member;
        setMembers((prev) =>
          prev.map((m) => (m.id === tempMember.id ? created : m))
        );
      })
      .catch((e) => {
        console.error(e);
        setMembers((prev) => prev.filter((m) => m.id !== tempMember.id));
        toast({
          title: "Could not add friend",
          description: "Please try again.",
          variant: "destructive",
        });
      });
    return tempMember;
  };

  useEffect(() => {
    (async () => {
      try {
        const me = await base44.auth.me();
        setUser(me);
        setPaidBy(me.id);
        const t = await base44.entities.Trip.get(id);
        setTrip(t);
        setForm((f) => ({ ...f, localCurrency: t.currency || "USD" }));
        const [sgs, mbs] = await Promise.all([
          base44.entities.Subgroup.filter({ trip_id: id }),
          base44.entities.TripMember.filter({ trip_id: id }),
        ]);
        setSubgroups(sgs);
        setMembers(mbs.filter(isParticipantMember));
        if (expenseId) {
          const exp = await base44.entities.Expense.get(expenseId);
          const partial = exp.payment_status === "partial" || exp.payment_status === "pending";
          setForm({
            amount: exp.original_amount ? String(exp.original_amount) : String(exp.amount ?? ""),
            tax: exp.tax ? String(exp.tax) : "",
            isPartial: partial,
            amountPaid: String(exp.amount_paid ?? ""),
            dueDate: exp.due_date || "",
            description: exp.description || "",
            date: exp.date || new Date().toISOString().slice(0, 10),
            subgroup_id: exp.subgroup_id || "",
            receipt_url: exp.receipt_url || "",
            localCurrency: exp.original_currency || t.currency || "USD",
          });
          setSplitBetween(exp.split_between || []);
          setSplitMode(exp.split_mode || "equal");
          setShares(exp.shares || {});
          setExactAmounts(exp.exact_amounts || {});
          setLineItems(exp.line_items || []);
          if (exp.payers && Object.keys(exp.payers).length > 0) {
            setPayers(exp.payers);
            setMultiPayer(true);
          }
          setExisting(exp);
          setPaidBy(exp.paid_by);
          if (exp.subgroup_id) userPickedRef.current = true;
          if (exp.original_currency && exp.original_currency !== t.currency) {
            setConvertedAmount(exp.amount);
          }
        }
      } catch (e) {
        console.error(e);
      }
    })();
  }, [id, expenseId]);

  const update = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    const tripCurrency = trip?.currency;
    const amt = parseFloat(form.amount);
    if (!tripCurrency || !amt || form.localCurrency === tripCurrency) {
      setConvertedAmount(null);
      setConvertedTax(null);
      return;
    }
    let cancelled = false;
    setConverting(true);
    (async () => {
      try {
        const res = await base44.functions.invoke("convertCurrency", {
          amount: amt,
          from: form.localCurrency,
          to: tripCurrency,
        });
        if (!cancelled) {
          setConvertedAmount(res.data?.converted ?? null);
          const rate = res.data?.rate;
          const taxVal = parseFloat(form.tax) || 0;
          setConvertedTax(rate && taxVal ? round2(taxVal * rate) : null);
        }
      } catch (e) {
        if (!cancelled) setConvertedAmount(null);
        setConvertedTax(null);
      } finally {
        if (!cancelled) setConverting(false);
      }
    })();
    return () => { cancelled = true; };
  }, [form.amount, form.tax, form.localCurrency, trip?.currency]);

  const pickSubgroup = (sgId) => {
    setForm((f) => ({ ...f, subgroup_id: sgId }));
    const sg = subgroups.find((s) => s.id === sgId);
    const ids = sg && sg.member_ids && sg.member_ids.length > 0
      ? sg.member_ids
      : members.map((m) => m.user_id);
    setSplitBetween(ids);
    setShares({});
    setExactAmounts({});
  };

  const toggleMultiPayer = (on) => {
    setMultiPayer(on);
    if (on && Object.keys(payers).length === 0 && user) {
      setPayers({ [user.id]: parseFloat(form.amount) || 0 });
    }
  };

  const createCategory = async () => {
    const name = newCatName.trim();
    if (!name) return;
    setCreatingCat(true);
    try {
      const res = await base44.functions.invoke("createSubgroup", {
        name,
        trip_id: id,
        member_ids: members.map((m) => m.user_id),
        color: DEFAULT_SUBGROUP_COLOR,
        icon: "Tag",
      });
      if (res.status >= 400) throw new Error(res.data?.error || "Failed");
      const sg = res.data.record;
      setSubgroups((prev) => [...prev, sg]);
      setNewCatName("");
      setShowNewCat(false);
      pickSubgroup(sg.id);
    } catch (e) {
      console.error(e);
      toast({
        title: "Could not create category",
        description: "Please try again.",
        variant: "destructive",
      });
    }
    setCreatingCat(false);
  };

  const createSuggestion = async (cat) => {
    setCreatingCat(true);
    try {
      const res = await base44.functions.invoke("createSubgroup", {
        name: cat.name,
        trip_id: id,
        member_ids: members.map((m) => m.user_id),
        color: cat.color,
        icon: cat.icon,
      });
      if (res.status >= 400) throw new Error(res.data?.error || "Failed");
      const sg = res.data.record;
      setSubgroups((prev) => [...prev, sg]);
      pickSubgroup(sg.id);
    } catch (e) {
      console.error(e);
      toast({
        title: "Could not add category",
        description: "Please try again.",
        variant: "destructive",
      });
    }
    setCreatingCat(false);
  };

  const ensureMiscCategory = async () => {
    if (miscRef.current) return miscRef.current;
    const existing = subgroups.find((s) => s.name.trim().toLowerCase() === "misc");
    if (existing) {
      miscRef.current = existing;
      return existing;
    }
    const res = await base44.functions.invoke("createSubgroup", {
      name: "Misc",
      trip_id: id,
      member_ids: members.map((m) => m.user_id),
      color: DEFAULT_SUBGROUP_COLOR,
      icon: "Tag",
    });
    if (res.status >= 400) throw new Error(res.data?.error || "Failed to create Misc");
    const sg = res.data.record;
    setSubgroups((prev) => [...prev, sg]);
    miscRef.current = sg;
    return sg;
  };

  const classifyCategory = async (title) => {
    if (isDemo || !title.trim() || userPickedRef.current) return;
    setClassifying(true);
    try {
      const res = await base44.functions.invoke("classifyExpenseCategory", {
        trip_id: id,
        title,
      });
      const data = res.data || {};
      let targetId = null;
      if (data.ok && data.subgroup_id && data.confidence === "high") {
        const sg = subgroups.find((s) => s.id === data.subgroup_id);
        if (sg) targetId = sg.id;
      }
      if (!targetId) {
        const misc = await ensureMiscCategory();
        targetId = misc.id;
      }
      pickSubgroup(targetId);
      setAiSuggestedId(targetId);
    } catch (e) {
      console.error(e);
    }
    setClassifying(false);
  };

  const handleDescriptionBlur = () => {
    classifyCategory(form.description);
  };

  const handleSubmit = async () => {
    if (!form.amount || !form.description.trim()) return;
    let resolvedSubgroupId = form.subgroup_id;
    let resolvedSplit = splitBetween;
    if (!resolvedSubgroupId) {
      try {
        const misc = await ensureMiscCategory();
        resolvedSubgroupId = misc.id;
        resolvedSplit = (misc.member_ids && misc.member_ids.length > 0)
          ? misc.member_ids
          : members.map((m) => m.user_id);
        setForm((f) => ({ ...f, subgroup_id: misc.id }));
        setSplitBetween(resolvedSplit);
      } catch (e) {
        console.error(e);
      }
    }
    if (!resolvedSubgroupId) return;
    if (needsReview) {
      const validPayer = selectableMembers.some((m) => m.user_id === paidBy);
      if (!validPayer) {
        toast({
          title: "Assign a new payer",
          description: "This expense was paid by a removed member. Pick a current member as the payer before saving.",
          variant: "destructive",
        });
        return;
      }
    }
    setSaving(true);
    try {
      const localAmount = parseFloat(form.amount);
      const tripCurrency = trip.currency;
      const isForeign = form.localCurrency !== tripCurrency;
      const masterAmount =
        isForeign && convertedAmount != null ? convertedAmount : localAmount;
      const taxVal =
        isForeign && convertedTax != null ? convertedTax : (form.tax ? parseFloat(form.tax) : 0);

      let amountPaid = masterAmount;
      let paymentStatus = "paid";
      let amountPending = 0;
      let dueDate = null;
      if (form.isPartial) {
        amountPaid = parseFloat(form.amountPaid) || 0;
        amountPending = Math.max(0, masterAmount - amountPaid);
        paymentStatus =
          amountPending < 0.01 ? "paid" : amountPaid > 0 ? "partial" : "pending";
        dueDate = form.dueDate || null;
      }
      const paidForValidation = amountPaid;
      if (splitMode === "percentage") {
        const sumPct = splitBetween.reduce((s, u) => s + (shares[u] || 0), 0);
        if (Math.abs(sumPct - 100) > 0.5) {
          toast({
            title: "Percentages must total 100%",
            description: `Currently ${sumPct.toFixed(1)}%.`,
            variant: "destructive",
          });
          setSaving(false);
          return;
        }
      } else if (splitMode === "exact") {
        const sumExact = splitBetween.reduce((s, u) => s + (exactAmounts[u] || 0), 0);
        if (Math.abs(sumExact - paidForValidation) > 0.01) {
          toast({
            title: "Exact amounts must match the total",
            description: `Totals ${sumExact.toFixed(2)} but paid is ${paidForValidation.toFixed(2)}.`,
            variant: "destructive",
          });
          setSaving(false);
          return;
        }
      } else if (splitMode === "shares") {
        const totalShares = splitBetween.reduce((s, u) => s + (shares[u] || 0), 0);
        if (totalShares <= 0) {
          toast({
            title: "Assign at least one share",
            description: "Give each participant a share greater than zero.",
            variant: "destructive",
          });
          setSaving(false);
          return;
        }
      }

      if (multiPayer && Object.keys(payers).length > 0) {
        const sumPayers = Object.values(payers).reduce(
          (s, v) => s + (parseFloat(v) || 0),
          0
        );
        if (Math.abs(sumPayers - paidForValidation) > 0.01) {
          toast({
            title: "Payer amounts must match the total paid",
            description: `Payers total ${sumPayers.toFixed(2)} but paid is ${paidForValidation.toFixed(2)}.`,
            variant: "destructive",
          });
          setSaving(false);
          return;
        }
      }

      const payload = {
        trip_id: id,
        subgroup_id: resolvedSubgroupId,
        amount: masterAmount,
        tax: taxVal,
        original_amount: isForeign ? localAmount : null,
        original_currency: isForeign ? form.localCurrency : null,
        amount_paid: amountPaid,
        amount_pending: amountPending,
        payment_status: paymentStatus,
        due_date: dueDate,
        description: form.description.trim(),
        date: form.date,
        receipt_url: form.receipt_url || null,
        split_between: resolvedSplit,
        split_mode: splitMode,
        shares: splitMode === "percentage" || splitMode === "shares" ? shares : null,
        exact_amounts: splitMode === "exact" ? exactAmounts : null,
        payers: multiPayer && Object.keys(payers).length > 0 ? payers : null,
        line_items: lineItems && lineItems.length > 0 ? lineItems : null,
      };
      if (isEdit && needsReview) {
        const payerMember = selectableMembers.find((m) => m.user_id === paidBy);
        payload.paid_by = paidBy;
        payload.paid_by_name = payerMember?.user_name || user?.display_name || user?.full_name || "";
        payload.paid_by_avatar_url = payerMember?.avatar_url || null;
        payload.needs_review = false;
      }
      if (isEdit) {
        if (isOwnerEdit) {
          const prev = await base44.entities.Expense.get(expenseId);
          await updateExpense(expenseId, payload, prev);
        } else {
          const res = await base44.functions.invoke("updateExpense", {
            expense_id: expenseId,
            payload,
          });
          if (res.status >= 400) throw new Error(res.data?.error || "Failed to update");
        }
        navigate(`/trip/${id}`);
      } else {
        const payerMember = members.find((m) => m.user_id === paidBy);
        const fullPayload = {
          ...payload,
          paid_by: paidBy || user.id,
          paid_by_name: payerMember?.user_name || user.display_name || user.full_name || user.email,
          paid_by_avatar_url: payerMember?.avatar_url || user.avatar_url || null,
        };
        const res = await createExpense(fullPayload);
        if (res.status === "pending") {
          toast({
            title: "Saved offline",
            description: "Your expense will sync when you're back online.",
          });
        }
        navigate(`/trip/${id}`);
      }
    } catch (e) {
      console.error(e);
      toast({
        title: "Could not save expense",
        description: "Something went wrong. Please try again.",
        variant: "destructive",
      });
    }
    setSaving(false);
  };

  const sym = getCurrency(form.localCurrency).symbol || "$";
  const tripSym = trip?.currency_symbol || "$";
  const isForeign = trip && form.localCurrency !== trip.currency;
  const localAmount = parseFloat(form.amount) || 0;
  const masterAmount = isForeign && convertedAmount != null ? convertedAmount : localAmount;
  const masterPaid = form.isPartial ? parseFloat(form.amountPaid) || 0 : masterAmount;
  const currentMember = members.find((m) => m.user_id === user?.id);
  const isAdmin = !isEdit && !!currentMember && (currentMember.role === "admin" || currentMember.role === "co_admin");
  const isOwnerEdit = isEdit && existing?.paid_by === user?.id;
  const isDemo = !!trip?.is_demo;
  const canManage =
    isEdit &&
    !!existing &&
    (isOwnerEdit || currentMember?.role === "admin" || currentMember?.role === "co_admin");
  const needsReview = isEdit && !!existing?.needs_review;
  const selectableMembers = needsReview
    ? members.filter((m) => m.status !== "ghost")
    : members;
  const paidByIsGhost = needsReview && !!paidBy && !selectableMembers.some((m) => m.user_id === paidBy);
  const canSave = !saving && !!form.amount && !!form.description.trim() && !paidByIsGhost;

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const res = await base44.functions.invoke("deleteExpense", { expense_id: expenseId });
      if (res.status >= 400) throw new Error(res.data?.error || "Failed");
      toast({ title: "Expense deleted" });
      navigate(`/trip/${id}`);
    } catch (e) {
      console.error(e);
      toast({ title: "Could not delete expense", variant: "destructive" });
    }
    setDeleting(false);
  };

  const applyDraft = (draft) => {
    setForm((f) => ({
      ...f,
      description: draft.description || f.description,
      amount: draft.amount != null ? String(draft.amount) : f.amount,
      tax: draft.tax ? String(draft.tax) : f.tax,
      date: draft.date || f.date,
      subgroup_id: draft.subgroup_id || f.subgroup_id,
      localCurrency: draft.currency || f.localCurrency,
    }));
    if (draft.split_between && draft.split_between.length > 0) setSplitBetween(draft.split_between);
    if (draft.split_mode) setSplitMode(draft.split_mode);
    if (draft.multi_payer && draft.payers) {
      setPayers(draft.payers);
      setMultiPayer(true);
    }
    toast({ title: "Draft applied", description: "Review the form and tap Save." });
  };

  return (
    <div className="min-h-screen bg-background">
      <header
        className="sticky top-0 z-20 bg-background/80 backdrop-blur-md border-b border-border"
        style={{ paddingTop: "env(safe-area-inset-top)" }}
      >
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center gap-3">
          <button
            onClick={() => navigate(`/trip/${id}`)}
            aria-label="Cancel and go back"
            className="min-w-[44px] min-h-[44px] p-2 -ml-2 rounded-lg hover:bg-secondary flex items-center justify-center"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="font-bold text-lg text-foreground">
            {isEdit ? "Edit Expense" : "Add Expense"}
          </h1>
          {!isDemo && (
            <Button
              onClick={handleSubmit}
              disabled={!canSave}
              className="ml-auto rounded-xl h-9 px-4"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : isEdit ? "Update" : "Save"}
            </Button>
          )}
        </div>
      </header>

      <ReadOnlyDemoBanner visible={isDemo} />

      <main className="max-w-2xl mx-auto px-4 py-5 pb-28">
        <fieldset disabled={isDemo} className="border-0 p-0 m-0 space-y-4">
        {needsReview && (
          <div className="p-3 rounded-2xl bg-warning/10 border border-warning/30 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-warning">
                This expense needs review
              </p>
              <p className="text-xs text-warning/80 mt-0.5">
                It referenced a removed member. Their share was redistributed — please verify the payer and participants, then save.
                {paidByIsGhost && " A new payer is required before you can save."}
              </p>
            </div>
          </div>
        )}

        {/* Card 1 — Amount & Category */}
        <div className={CARD_CLS}>
          <div className="text-center">
            <div className="flex items-center justify-center gap-2 mb-2">
              <span className="text-sm text-muted-foreground">Currency</span>
              <Select
                value={form.localCurrency}
                onValueChange={(v) => update("localCurrency", v)}
              >
                <SelectTrigger className="w-[110px] h-8 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCIES.map((c) => (
                    <SelectItem key={c.code} value={c.code}>
                      {c.code}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Label className="text-muted-foreground text-sm">Amount</Label>
            <div className="flex items-center justify-center gap-1 mt-2">
              <span className="text-3xl font-bold text-muted-foreground">{sym}</span>
              <Input
                type="number"
                inputMode="decimal"
                step="0.01"
                value={form.amount}
                onChange={(e) => update("amount", e.target.value)}
                placeholder="0.00"
                className="text-3xl font-bold text-center border-0 border-b-2 rounded-none focus-visible:ring-0 max-w-[200px]"
                autoFocus
              />
            </div>
            {autoFilled && (
              <p className="text-xs text-primary/70 mt-1">Auto-filled from receipt</p>
            )}
            {isForeign && (
              <p className="text-xs text-muted-foreground mt-2 flex items-center justify-center gap-1">
                {converting ? (
                  <>
                    <RefreshCw className="w-3 h-3 animate-spin" />
                    Converting…
                  </>
                ) : convertedAmount != null ? (
                  <>
                    ≈ {tripSym}
                    {convertedAmount.toFixed(2)} {trip.currency}
                  </>
                ) : (
                  <span className="text-warning">
                    Conversion needs internet — will use entered amount
                  </span>
                )}
              </p>
            )}
          </div>

          <div>
            <Label htmlFor="tax">Tax (optional)</Label>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-muted-foreground">{sym}</span>
              <Input
                id="tax"
                type="number"
                inputMode="decimal"
                step="0.01"
                value={form.tax}
                onChange={(e) => update("tax", e.target.value)}
                placeholder="0.00"
              />
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Split proportionally across selected members.
            </p>
          </div>

          <div>
            <Label htmlFor="desc">What was it for?</Label>
            <Input
              id="desc"
              value={form.description}
              onChange={(e) => update("description", e.target.value)}
              onBlur={handleDescriptionBlur}
              placeholder="Dinner at the beach"
            />
          </div>

          <div>
            <Label htmlFor="date">Date</Label>
            <Input
              id="date"
              type="date"
              value={form.date}
              onChange={(e) => update("date", e.target.value)}
            />
          </div>

          <div className="rounded-xl bg-secondary/40 border border-border p-3">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isPartial}
                onChange={(e) => update("isPartial", e.target.checked)}
                className="w-4 h-4 rounded accent-primary"
              />
              <span className="text-sm font-medium text-foreground">
                Partial / future payment
              </span>
            </label>
            {form.isPartial && (
              <>
                <p className="text-xs text-muted-foreground mt-1 mb-3">
                  Track an expense that isn't fully paid yet (e.g. rent with a
                  deposit and a balance due later).
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="amount-paid">Amount paid so far ({tripSym})</Label>
                    <Input
                      id="amount-paid"
                      type="number"
                      step="0.01"
                      value={form.amountPaid}
                      onChange={(e) => update("amountPaid", e.target.value)}
                      placeholder="0.00"
                    />
                  </div>
                  <div>
                    <Label htmlFor="due-date">Due date (optional)</Label>
                    <Input
                      id="due-date"
                      type="date"
                      value={form.dueDate}
                      onChange={(e) => update("dueDate", e.target.value)}
                    />
                  </div>
                </div>
              </>
            )}
          </div>

          <div>
            <Label>Category</Label>
            {subgroups.length === 0 && (
              <p className="text-sm text-muted-foreground mt-1 mb-2">
                No categories yet — create one below.
              </p>
            )}
            <div className="flex gap-2 flex-wrap mt-2 items-center">
              {subgroups.map((sg) => (
                <CategoryChip
                  key={sg.id}
                  label={sg.name}
                  selected={form.subgroup_id === sg.id}
                  color={sg.color}
                  onClick={() => {
                    userPickedRef.current = true;
                    setAiSuggestedId(null);
                    pickSubgroup(sg.id);
                  }}
                />
              ))}
              {DEFAULT_CATEGORIES.filter(
                (c) =>
                  !subgroups.some(
                    (s) => s.name.toLowerCase() === c.name.toLowerCase()
                  )
              ).map((cat) => (
                <CategoryChip
                  key={`sug-${cat.name}`}
                  label={cat.name}
                  variant="suggested"
                  disabled={creatingCat}
                  onClick={() => createSuggestion(cat)}
                  icon={<Plus className="w-3 h-3" />}
                />
              ))}
              {!showNewCat ? (
                <CategoryChip
                  label="New"
                  variant="add"
                  onClick={() => setShowNewCat(true)}
                  icon={<Plus className="w-3 h-3" />}
                />
              ) : (
                <div className="flex items-center gap-1">
                  <Input
                    autoFocus
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") { e.preventDefault(); createCategory(); }
                      if (e.key === "Escape") { setShowNewCat(false); setNewCatName(""); }
                    }}
                    placeholder="Category name"
                    className="h-8 w-36 text-sm"
                  />
                  <button
                    type="button"
                    onClick={createCategory}
                    disabled={!newCatName.trim() || creatingCat}
                    className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center disabled:opacity-50"
                  >
                    {creatingCat ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setShowNewCat(false); setNewCatName(""); }}
                    className="w-8 h-8 rounded-full bg-secondary text-muted-foreground flex items-center justify-center"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
            {classifying && (
              <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
                <Loader2 className="w-3 h-3 animate-spin" /> Suggesting category…
              </p>
            )}
            {aiSuggestedId && form.subgroup_id === aiSuggestedId && !classifying && (
              <p className="text-xs text-primary/80 mt-2 flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> AI suggested — tap another category to change
              </p>
            )}
          </div>
        </div>

        {/* Card 2 — Payer & Split */}
        <div className={CARD_CLS}>
          <div>
            <div className="flex items-center justify-between mb-2">
              <Label>Who paid?</Label>
              <label className="flex items-center gap-2 cursor-pointer">
                <span className="text-xs text-muted-foreground">Split payment</span>
                <input
                  type="checkbox"
                  checked={multiPayer}
                  onChange={(e) => toggleMultiPayer(e.target.checked)}
                  className="w-4 h-4 rounded accent-primary"
                />
              </label>
            </div>
            {multiPayer ? (
              <PayerPanel
                members={selectableMembers}
                payers={payers}
                onPayersChange={setPayers}
                totalPaid={masterPaid}
                currencySymbol={tripSym}
                onAddGuest={createGuestMember}
              />
            ) : needsReview && canManage ? (
              <Select value={paidBy || ""} onValueChange={setPaidBy}>
                <SelectTrigger className="w-full h-10">
                  <SelectValue placeholder="Assign a new payer" />
                </SelectTrigger>
                <SelectContent>
                  {selectableMembers.map((m) => (
                    <SelectItem key={m.user_id} value={m.user_id}>
                      {m.user_name}
                      {m.status === "guest" ? " (guest)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : !isEdit && isAdmin ? (
              <Select value={paidBy || user?.id || ""} onValueChange={setPaidBy}>
                <SelectTrigger className="w-full h-10">
                  <SelectValue placeholder="Select who paid" />
                </SelectTrigger>
                <SelectContent>
                  {members.map((m) => (
                    <SelectItem key={m.user_id} value={m.user_id}>
                      {m.user_name}
                      {m.status === "guest" ? " (guest)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <p className="text-sm text-muted-foreground">
                {user?.display_name || user?.full_name || "You"} paid this expense.
              </p>
            )}
          </div>

          <div>
            <Label>Split</Label>
            <p className="text-xs text-muted-foreground mb-2">
              Choose how to share this expense across participants.
            </p>
            <SplitPanel
              members={selectableMembers}
              splitBetween={splitBetween}
              onSplitBetween={setSplitBetween}
              splitMode={splitMode}
              onSplitModeChange={(m) => {
                setSplitMode(m);
                if (m === "exact" && lineItems.length > 0) {
                  // keep exact amounts from line items
                }
              }}
              shares={shares}
              onSharesChange={setShares}
              exactAmounts={exactAmounts}
              onExactAmountsChange={setExactAmounts}
              totalAmount={masterPaid}
              currencySymbol={tripSym}
              onAddGuest={createGuestMember}
            />
          </div>
        </div>

        {/* Card 3 — Receipt */}
        <div className={CARD_CLS}>
          <div>
            <Label>Receipt Photo (optional)</Label>
            <div className="mt-1">
              <ReceiptUpload
                receiptUrl={form.receipt_url}
                onUpload={(url) => update("receipt_url", url)}
                onExtracted={(data) => {
                  setForm((f) => {
                    const next = { ...f };
                    if (data.amount != null) next.amount = String(data.amount);
                    if (data.tax != null) next.tax = String(data.tax);
                    if (data.description) next.description = data.description;
                    if (data.date) next.date = data.date;
                    if (data.currency) next.localCurrency = data.currency;
                    return next;
                  });
                  if (data.line_items && data.line_items.length > 0) {
                    setLineItems(
                      data.line_items.map((li) => ({
                        description: li.description || "",
                        amount: li.amount || 0,
                        assigned_to: [],
                      }))
                    );
                  }
                  if (data && (data.amount || data.description || data.date || data.tax)) {
                    setAutoFilled(true);
                  }
                }}
              />
            </div>
          </div>

          {lineItems.length > 0 && (
            <div>
              <Label>Receipt Items</Label>
              <div className="mt-1">
                <LineItemEditor
                  lineItems={lineItems}
                  onLineItemsChange={(items, totals) => {
                    setLineItems(items);
                    if (totals) {
                      setExactAmounts(totals);
                      setSplitMode("exact");
                    }
                  }}
                  members={selectableMembers}
                  splitBetween={splitBetween}
                  currencySymbol={sym}
                />
              </div>
            </div>
          )}
        </div>

        {isEdit && canManage && !isDemo && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="destructive"
                className="w-full rounded-xl h-12 text-base"
                disabled={deleting}
              >
                {deleting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                Delete Expense
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete this expense?</AlertDialogTitle>
                <AlertDialogDescription>
                  This expense will be moved to trash. You can restore it from the Trash in this trip.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  onClick={handleDelete}
                >
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
        </fieldset>
      </main>
      {!isDemo && (
      <ExpenseHelperChat
      tripId={id}
      trip={trip}
      members={members}
      subgroups={subgroups}
      onApplyDraft={applyDraft}
      />
      )}
      <LineArtFooter />
    </div>
  );
}