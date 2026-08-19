import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { getAmountPaid, getAmountPending } from "@/lib/splitCalculator";
import { useToast } from "@/components/ui/use-toast";

export default function RecordPaymentDialog({
  open,
  onClose,
  expense,
  currencySymbol,
  onChanged,
  onOptimisticUpdate,
}) {
  const [pay, setPay] = useState("");
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();
  const sym = currencySymbol || "$";

  const total = expense?.amount || 0;
  const paid = expense ? getAmountPaid(expense) : 0;
  const pending = expense ? getAmountPending(expense) : 0;

  const handleSubmit = async () => {
    const payAmount = parseFloat(pay) || 0;
    if (payAmount <= 0) return;
    const newPaid = Math.min(paid + payAmount, total);
    const newPending = Math.max(0, total - newPaid);
    const newStatus =
      newPending < 0.01 ? "paid" : newPaid > 0 ? "partial" : "pending";
    const patch = {
      amount_paid: newPaid,
      amount_pending: newPending,
      payment_status: newStatus,
    };
    onOptimisticUpdate?.(expense.id, patch);
    setPay("");
    onClose();
    setSaving(true);
    try {
      const res = await base44.functions.invoke("updateExpense", {
        expense_id: expense.id,
        payload: patch,
      });
      if (res.status >= 400) throw new Error(res.data?.error || "Failed");
      onChanged();
    } catch (e) {
      console.error(e);
      toast({
        title: "Payment not saved",
        description: "Reverting to the previous balance.",
        variant: "destructive",
      });
      onChanged();
    }
    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Record Payment</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="p-3 rounded-lg bg-secondary/50 text-sm space-y-1">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total</span>
              <span className="font-medium">
                {sym}
                {total.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Paid</span>
              <span className="font-medium text-primary">
                {sym}
                {paid.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Pending</span>
              <span className="font-medium text-foreground">
                {sym}
                {pending.toFixed(2)}
              </span>
            </div>
          </div>
          <div>
            <Label htmlFor="pay-amount">Amount being paid now</Label>
            <Input
              id="pay-amount"
              type="number"
              step="0.01"
              value={pay}
              onChange={(e) => setPay(e.target.value)}
              placeholder="0.00"
              autoFocus
            />
          </div>
          <button
            onClick={() => setPay(pending.toFixed(2))}
            className="text-xs text-primary underline"
          >
            Pay full pending amount
          </button>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={saving || !pay}>
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              "Record Payment"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}