import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2, Undo2, Plus, Pencil, Trash2, CreditCard, RotateCcw } from "lucide-react";
import { fetchExpenseHistory } from "@/lib/expenseHistory";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";

const ACTION_META = {
  create: { label: "Created", icon: Plus, color: "text-green-600" },
  update: { label: "Edited", icon: Pencil, color: "text-blue-600" },
  delete: { label: "Deleted", icon: Trash2, color: "text-red-600" },
  payment: { label: "Payment recorded", icon: CreditCard, color: "text-purple-600" },
  undo: { label: "Undone", icon: RotateCcw, color: "text-muted-foreground" },
};

export default function EditHistoryDialog({ open, onClose, expense, onChanged }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [undoing, setUndoing] = useState(null);
  const { toast } = useToast();

  useEffect(() => {
    if (open && expense) {
      (async () => {
        setLoading(true);
        setLogs(await fetchExpenseHistory(expense.id));
        setLoading(false);
      })();
    }
  }, [open, expense]);

  const handleUndo = async (logId) => {
    setUndoing(logId);
    try {
      await base44.functions.invoke("undoExpenseEdit", { log_id: logId });
      toast({ title: "Change undone" });
      onChanged?.();
      onClose();
    } catch (e) {
      toast({
        title: "Could not undo",
        description: e?.response?.data?.error || "Please try again.",
        variant: "destructive",
      });
    }
    setUndoing(null);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit History</DialogTitle>
        </DialogHeader>
        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : logs.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">
            No history recorded yet.
          </p>
        ) : (
          <div className="space-y-2">
            {logs.map((log) => {
              const meta = ACTION_META[log.action] || ACTION_META.update;
              const Icon = meta.icon;
              const canUndo = log.action !== "undo";
              return (
                <div
                  key={log.id}
                  className="flex items-start gap-3 p-3 rounded-xl bg-card border border-border"
                >
                  <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${meta.color}`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground">{meta.label}</p>
                    <p className="text-xs text-muted-foreground">
                      {log.actor_name || "Someone"} ·{" "}
                      {new Date(log.created_date).toLocaleString("en", {
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                  {canUndo && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={undoing === log.id}
                      onClick={() => handleUndo(log.id)}
                      className="shrink-0"
                    >
                      {undoing === log.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Undo2 className="w-3.5 h-3.5" />
                      )}
                      Undo
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}