import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { base44 } from "@/api/base44Client";
import ReceiptUpload from "@/components/expenses/ReceiptUpload";
import MemberAvatar from "@/components/trips/MemberAvatar";
import LineArtFooter from "@/components/layout/LineArtFooter";
import { useToast } from "@/components/ui/use-toast";

export default function AddExpense() {
  const { id, expenseId } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(expenseId);
  const [user, setUser] = useState(null);
  const [trip, setTrip] = useState(null);
  const [subgroups, setSubgroups] = useState([]);
  const [members, setMembers] = useState([]);
  const [form, setForm] = useState({
    amount: "",
    amountPaid: "",
    dueDate: "",
    isPartial: false,
    description: "",
    date: new Date().toISOString().slice(0, 10),
    subgroup_id: "",
    receipt_url: "",
  });
  const [splitBetween, setSplitBetween] = useState([]);
  const [saving, setSaving] = useState(false);
  const [autoFilled, setAutoFilled] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    (async () => {
      try {
        const me = await base44.auth.me();
        setUser(me);
        const t = await base44.entities.Trip.get(id);
        setTrip(t);
        const [sgs, mbs] = await Promise.all([
          base44.entities.Subgroup.filter({ trip_id: id }),
          base44.entities.TripMember.filter({ trip_id: id }),
        ]);
        setSubgroups(sgs);
        setMembers(
          mbs.filter((m) => m.user_id && (!m.status || m.status === "claimed"))
        );
        if (expenseId) {
          const exp = await base44.entities.Expense.get(expenseId);
          const partial = exp.payment_status === "partial" || exp.payment_status === "pending";
          setForm({
            amount: String(exp.amount ?? ""),
            amountPaid: String(exp.amount_paid ?? ""),
            dueDate: exp.due_date || "",
            isPartial: partial,
            description: exp.description || "",
            date: exp.date || new Date().toISOString().slice(0, 10),
            subgroup_id: exp.subgroup_id || "",
            receipt_url: exp.receipt_url || "",
          });
          setSplitBetween(exp.split_between || []);
        }
      } catch (e) {
        console.error(e);
      }
    })();
  }, [id, expenseId]);

  const update = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const pickSubgroup = (sgId) => {
    setForm((f) => ({ ...f, subgroup_id: sgId }));
    const sg = subgroups.find((s) => s.id === sgId);
    if (sg && sg.member_ids && sg.member_ids.length > 0) {
      setSplitBetween(sg.member_ids);
    } else {
      setSplitBetween(members.map((m) => m.user_id));
    }
  };

  const toggleMember = (userId) => {
    setSplitBetween((prev) =>
      prev.includes(userId)
        ? prev.filter((u) => u !== userId)
        : [...prev, userId]
    );
  };

  const handleSubmit = async () => {
    if (!form.amount || !form.description.trim() || !form.subgroup_id) return;
    setSaving(true);
    try {
      const total = parseFloat(form.amount);
      let amountPaid = total;
      let paymentStatus = "paid";
      let amountPending = 0;
      let dueDate = null;
      if (form.isPartial) {
        amountPaid = parseFloat(form.amountPaid) || 0;
        amountPending = Math.max(0, total - amountPaid);
        paymentStatus =
          amountPending < 0.01 ? "paid" : amountPaid > 0 ? "partial" : "pending";
        dueDate = form.dueDate || null;
      }
      const payload = {
        trip_id: id,
        subgroup_id: form.subgroup_id,
        amount: total,
        amount_paid: amountPaid,
        amount_pending: amountPending,
        payment_status: paymentStatus,
        due_date: dueDate,
        description: form.description.trim(),
        date: form.date,
        receipt_url: form.receipt_url || null,
        split_between: splitBetween,
      };
      if (isEdit) {
        await base44.entities.Expense.update(expenseId, payload);
      } else {
        await base44.entities.Expense.create({
          ...payload,
          paid_by: user.id,
          paid_by_name: user.display_name || user.full_name || user.email,
          paid_by_avatar_url: user.avatar_url || null,
        });
      }
      navigate(`/trip/${id}`);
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

  const sym = trip?.currency_symbol || "$";

  return (
    <div className="min-h-screen bg-background">
      <header
        className="sticky top-0 z-10 bg-background/80 backdrop-blur-md border-b border-border"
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
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6 pb-20 space-y-5">
        {/* Amount */}
        <div className="text-center py-4">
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
        </div>

        {/* Description */}
        <div>
          <Label htmlFor="desc">What was it for?</Label>
          <Input
            id="desc"
            value={form.description}
            onChange={(e) => update("description", e.target.value)}
            placeholder="Dinner at the beach"
          />
        </div>

        {/* Date */}
        <div>
          <Label htmlFor="date">Date</Label>
          <Input
            id="date"
            type="date"
            value={form.date}
            onChange={(e) => update("date", e.target.value)}
          />
        </div>

        {/* Partial / future payment */}
        <div className="p-3 rounded-xl bg-secondary/50 border border-border">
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
                  <Label htmlFor="amount-paid">Amount paid so far</Label>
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

        {/* Subgroup (required) */}
        <div>
          <Label>Category *</Label>
          {subgroups.length === 0 ? (
            <p className="text-sm text-muted-foreground mt-1 p-3 rounded-xl bg-secondary/50 border border-border">
              No subgroups yet. Ask the trip admin to create categories first
              (e.g. Food, Lodging, Alcohol).
            </p>
          ) : (
            <div className="flex gap-2 flex-wrap mt-1">
              {subgroups.map((sg) => (
                <button
                  key={sg.id}
                  type="button"
                  onClick={() => pickSubgroup(sg.id)}
                  className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${
                    form.subgroup_id === sg.id
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-card border-border text-muted-foreground"
                  }`}
                >
                  {sg.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Receipt */}
        <div>
          <Label>Receipt Photo</Label>
          <div className="mt-1">
            <ReceiptUpload
              receiptUrl={form.receipt_url}
              onUpload={(url) => update("receipt_url", url)}
              onExtracted={(data) => {
                setForm((f) => ({
                  ...f,
                  amount: data.amount != null ? String(data.amount) : f.amount,
                  description: data.description || f.description,
                  date: data.date || f.date,
                }));
                if (data && (data.amount || data.description || data.date)) {
                  setAutoFilled(true);
                }
              }}
            />
          </div>
        </div>

        {/* Split between */}
        <div>
          <Label>Split Between</Label>
          <p className="text-xs text-muted-foreground mb-2">
            Auto-filled from the subgroup. Tap to tweak who shares this expense.
          </p>
          <div className="space-y-2">
            {members.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => toggleMember(m.user_id)}
                className={`w-full flex items-center gap-3 p-3 rounded-xl border-2 transition-colors ${
                  splitBetween.includes(m.user_id)
                    ? "border-primary bg-primary/5"
                    : "border-border bg-card opacity-50"
                }`}
              >
                <MemberAvatar name={m.user_name} avatarUrl={m.avatar_url} className="w-9 h-9" textClassName="text-sm" />
                <span className="font-medium text-foreground flex-1 text-left">
                  {m.user_name}
                </span>
                {splitBetween.includes(m.user_id) && (
                  <div className="w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                    <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Submit */}
        <Button
          onClick={handleSubmit}
          disabled={saving || !form.amount || !form.description.trim() || !form.subgroup_id}
          className="w-full rounded-xl h-12 text-base"
        >
          {saving ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : isEdit ? (
            "Update Expense"
          ) : (
            "Save Expense"
          )}
        </Button>
      </main>
      <LineArtFooter />
    </div>
  );
}