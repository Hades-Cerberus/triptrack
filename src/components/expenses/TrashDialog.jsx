import React, { useState, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { RotateCcw, Trash2, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { buildMemberRoster } from "@/lib/splitCalculator";

export default function TrashDialog({ open, onClose, expenses, members, subgroups, currencySymbol, onChanged }) {
  const { toast } = useToast();
  const [busyId, setBusyId] = useState(null);
  const sym = currencySymbol || "$";

  const roster = useMemo(
    () => buildMemberRoster(members, expenses, subgroups),
    [members, expenses, subgroups]
  );
  const memberName = (uid) =>
    roster.find((m) => m.user_id === uid)?.user_name || "Unknown participant";
  const subgroupName = (sgId) =>
    subgroups.find((s) => s.id === sgId)?.name || "—";

  const handleRestore = async (exp) => {
    setBusyId(exp.id);
    try {
      const res = await base44.functions.invoke("restoreExpense", {
        expense_id: exp.id,
      });
      if (res.status >= 400) throw new Error(res.data?.error || "Failed");
      toast({ title: "Expense restored" });
      onChanged?.();
    } catch (e) {
      console.error(e);
      toast({ title: "Could not restore", variant: "destructive" });
    }
    setBusyId(null);
  };

  const handlePurge = async (exp) => {
    if (!window.confirm("Permanently delete this expense? This cannot be undone.")) return;
    setBusyId(exp.id);
    try {
      const res = await base44.functions.invoke("deleteExpense", {
        expense_id: exp.id,
        permanent: true,
      });
      if (res.status >= 400) throw new Error(res.data?.error || "Failed");
      toast({ title: "Expense permanently deleted" });
      onChanged?.();
    } catch (e) {
      console.error(e);
      toast({ title: "Could not delete", variant: "destructive" });
    }
    setBusyId(null);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Trash2 className="w-4 h-4" />
            Trash
          </DialogTitle>
        </DialogHeader>
        {expenses.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">
            No deleted expenses here.
          </p>
        ) : (
          <div className="space-y-2">
            {expenses.map((exp) => (
              <div
                key={exp.id}
                className="flex items-center gap-3 p-3 rounded-xl border border-border bg-card"
              >
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-foreground text-sm truncate">
                    {exp.description || "Untitled"}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {sym}
                    {(exp.amount || 0).toFixed(2)} · {subgroupName(exp.subgroup_id)} ·{" "}
                    {memberName(exp.paid_by)}
                  </p>
                  {exp.deleted_at && (
                    <p className="text-xs text-muted-foreground/70 mt-0.5">
                      Deleted {new Date(exp.deleted_at).toLocaleDateString()}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="Restore"
                    disabled={busyId === exp.id}
                    onClick={() => handleRestore(exp)}
                  >
                    {busyId === exp.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <RotateCcw className="w-4 h-4" />
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Delete permanently"
                    disabled={busyId === exp.id}
                    onClick={() => handlePurge(exp)}
                    className="text-destructive hover:text-destructive"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}