import React, { useState } from "react";
import { Receipt, Clock, CreditCard, Pencil, History, Trash2, MessageCircle, AlertTriangle } from "lucide-react";
import { Image } from "@/components/ui/image";
import { getAmountPaid, getAmountPending, isPartiallyPaid } from "@/lib/splitCalculator";
import RecordPaymentDialog from "@/components/expenses/RecordPaymentDialog";
import MemberAvatar from "@/components/trips/MemberAvatar";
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

export default function ExpenseItem({
  expense,
  currencySymbol,
  subgroupName,
  currentUserId,
  canManage,
  onEdit,
  onDelete,
  onChanged,
  onOptimisticUpdate,
  onShowHistory,
  onShowComments,
  onOpen,
  readOnly,
}) {
  const [showPay, setShowPay] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const sym = currencySymbol || "$";
  const paid = getAmountPaid(expense);
  const pending = getAmountPending(expense);
  const partial = isPartiallyPaid(expense);
  const manageable = !readOnly && (canManage || (currentUserId && expense.paid_by === currentUserId));
  const hasOriginal = expense.original_currency && expense.original_amount != null;
  const status = partial ? "partial" : expense.payment_status === "pending" ? "pending" : "paid";
  const statusStyles = {
    paid: "bg-success/10 text-success",
    partial: "bg-primary/10 text-primary",
    pending: "bg-foreground/10 text-foreground",
  };
  const statusLabel = { paid: "Paid", partial: "Partial", pending: "Pending" };

  return (
    <>
      <div
        className={`p-3 rounded-xl bg-card border ${
          partial ? "border-primary/40 bg-primary/5" : "border-border"
        }`}
      >
        {/* Top row: icon, title, amount */}
        <div className="flex items-center gap-3">
          {expense.receipt_url ? (
            <Image
              src={expense.receipt_url}
              alt="Receipt"
              className="w-12 h-12 rounded-lg object-cover shrink-0"
              fittingType="fill"
            />
          ) : (
            <div
              className={`w-12 h-12 rounded-lg flex items-center justify-center shrink-0 ${
                partial ? "bg-primary/10" : "bg-secondary"
              }`}
            >
              {partial ? (
                <Clock className="w-5 h-5 text-primary" />
              ) : (
                <Receipt className="w-5 h-5 text-muted-foreground" />
              )}
            </div>
          )}
          <div className="flex-1 min-w-0">
            {onOpen ? (
              <button
                onClick={() => onOpen(expense)}
                className="text-left font-medium text-foreground line-clamp-2 break-words hover:text-primary active:text-primary/80 transition-colors"
              >
                {expense.description}
              </button>
            ) : (
              <p className="font-medium text-foreground line-clamp-2 break-words">
                {expense.description}
              </p>
            )}
            <div className="text-xs text-muted-foreground flex items-center gap-1.5 mt-0.5">
              <MemberAvatar
                name={expense.paid_by_name}
                avatarUrl={expense.paid_by_avatar_url}
                className="w-5 h-5"
                textClassName="text-[10px]"
              />
              <span className="truncate">
                {expense.paid_by_name}
                {subgroupName ? ` · ${subgroupName}` : ""}
                {expense.due_date &&
                  ` · due ${new Date(expense.due_date).toLocaleDateString("en", {
                    month: "short",
                    day: "numeric",
                  })}`}
              </span>
            </div>
          </div>
          <div className="text-right shrink-0">
            {expense.needs_review && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold mb-1 bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
                <AlertTriangle className="w-2.5 h-2.5" />
                Review
              </span>
            )}
            <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold mb-1 ${statusStyles[status]}`}>
              {statusLabel[status]}
            </span>
            {partial ? (
              <>
                <p className="font-bold text-primary">
                  {sym}
                  {paid.toFixed(2)}
                  <span className="text-xs text-primary font-medium">
                    {" "}
                    / {sym}
                    {(expense.amount || 0).toFixed(2)}
                  </span>
                </p>
                <p className="text-xs text-primary font-medium">
                  {sym}
                  {pending.toFixed(2)} pending
                </p>
              </>
            ) : (
              <p className="font-bold text-primary">
                {sym}
                {(expense.amount || 0).toFixed(2)}
              </p>
            )}
            {hasOriginal && (
              <p className="text-[10px] text-muted-foreground">
                ≈ {expense.original_amount.toFixed(2)} {expense.original_currency}
              </p>
            )}
            {expense.tax > 0 && (
              <p className="text-[10px] text-muted-foreground">
                incl. {sym}{expense.tax.toFixed(2)} tax
              </p>
            )}
            {expense.date && (
              <p className="text-xs text-muted-foreground">
                {new Date(expense.date).toLocaleDateString("en", {
                  month: "short",
                  day: "numeric",
                })}
              </p>
            )}
          </div>
        </div>
        {/* Bottom row: action buttons */}
        <div className="flex items-center justify-end gap-1 mt-2 pt-2 border-t border-border/60">
          {onShowComments && (
            <button
              onClick={() => onShowComments(expense)}
              aria-label="Comments"
              className="shrink-0 min-w-[40px] min-h-[40px] p-2 rounded-lg text-muted-foreground hover:bg-secondary flex items-center justify-center"
            >
              <MessageCircle className="w-4 h-4" />
            </button>
          )}
          {onShowHistory && (
            <button
              onClick={() => onShowHistory(expense)}
              aria-label="Edit history"
              className="shrink-0 min-w-[40px] min-h-[40px] p-2 rounded-lg text-muted-foreground hover:bg-secondary flex items-center justify-center"
            >
              <History className="w-4 h-4" />
            </button>
          )}
          {manageable && onEdit && (
            <button
              onClick={() => onEdit(expense)}
              aria-label="Edit expense"
              className="shrink-0 min-w-[40px] min-h-[40px] p-2 rounded-lg text-muted-foreground hover:bg-secondary flex items-center justify-center"
            >
              <Pencil className="w-4 h-4" />
            </button>
          )}
          {manageable && onDelete && (
            <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
              <AlertDialogTrigger asChild>
                <button
                  aria-label="Delete expense"
                  className="shrink-0 min-w-[40px] min-h-[40px] p-2 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive flex items-center justify-center"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete this expense?</AlertDialogTitle>
                  <AlertDialogDescription>
                    "{expense.description}" will be moved to trash. You can restore it from the Trash in this trip.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    onClick={() => { setConfirmDelete(false); onDelete(expense); }}
                  >
                    Delete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
          {partial && !readOnly && (
            <button
              onClick={() => setShowPay(true)}
              aria-label="Record payment"
              className="shrink-0 min-w-[44px] min-h-[44px] p-2 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 flex items-center justify-center"
            >
              <CreditCard className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <RecordPaymentDialog
        open={showPay}
        onClose={() => setShowPay(false)}
        expense={expense}
        currencySymbol={sym}
        onChanged={onChanged}
        onOptimisticUpdate={onOptimisticUpdate}
      />
    </>
  );
}