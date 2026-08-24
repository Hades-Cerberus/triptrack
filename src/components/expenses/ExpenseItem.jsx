import React, { useState } from "react";
import { Receipt, Clock, CreditCard, Pencil, History, Trash2, MessageCircle, AlertTriangle } from "lucide-react";
import { Image } from "@/components/ui/image";
import { getAmountPaid, getAmountPending, isPartiallyPaid } from "@/lib/splitCalculator";
import { STATUS_CHIP, STATUS_LABEL } from "@/lib/statusColors";
import RecordPaymentDialog from "@/components/expenses/RecordPaymentDialog";
import MemberAvatar from "@/components/trips/MemberAvatar";
import SwipeableRow from "@/components/expenses/SwipeableRow";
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

  const swipeActions = [];
  if (onShowComments) {
    swipeActions.push({
      label: "Comments",
      icon: <MessageCircle className="w-4 h-4" />,
      onClick: () => onShowComments(expense),
      className: "bg-card text-muted-foreground hover:bg-secondary",
    });
  }
  if (onShowHistory) {
    swipeActions.push({
      label: "Edit history",
      icon: <History className="w-4 h-4" />,
      onClick: () => onShowHistory(expense),
      className: "bg-card text-muted-foreground hover:bg-secondary",
    });
  }

  const content = (
    <div
      className={`p-2.5 rounded-xl bg-card border ${
        partial ? "border-warning/40 bg-warning/5" : "border-border"
      }`}
    >
      <div className="flex items-center gap-2.5">
        {/* Leading icon / thumbnail */}
        {expense.receipt_url ? (
          <Image
            src={expense.receipt_url}
            alt="Receipt"
            className="w-10 h-10 rounded-xl object-cover shrink-0"
            fittingType="fill"
          />
        ) : (
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              partial ? "bg-warning/10" : "bg-secondary"
            }`}
          >
            {partial ? (
              <Clock className="w-4 h-4 text-warning" />
            ) : (
              <Receipt className="w-4 h-4 text-muted-foreground" />
            )}
          </div>
        )}

        {/* Title + payer • category subtitle */}
        <div className="flex-1 min-w-0">
          {onOpen ? (
            <button
              onClick={() => onOpen(expense)}
              className="text-left font-medium text-foreground line-clamp-1 break-words hover:text-primary active:text-primary/80 transition-colors"
            >
              {expense.description}
            </button>
          ) : (
            <p className="font-medium text-foreground line-clamp-1 break-words">
              {expense.description}
            </p>
          )}
          <div className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
            <MemberAvatar
              name={expense.paid_by_name}
              avatarUrl={expense.paid_by_avatar_url}
              className="w-4 h-4"
              textClassName="text-[8px]"
            />
            <span className="truncate">
              {expense.paid_by_name}
              {subgroupName ? ` · ${subgroupName}` : ""}
            </span>
          </div>
        </div>

        {/* Amount + status + quick actions */}
        <div className="flex flex-col items-end gap-1 shrink-0">
          <div className="flex items-center gap-1">
            {manageable && onEdit && (
              <button
                onClick={() => onEdit(expense)}
                aria-label="Edit expense"
                className="w-7 h-7 rounded-lg text-muted-foreground hover:bg-secondary flex items-center justify-center"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            )}
            {manageable && onDelete && (
              <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
                <AlertDialogTrigger asChild>
                  <button
                    aria-label="Delete expense"
                    className="w-7 h-7 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive flex items-center justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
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
                className="w-7 h-7 rounded-lg bg-warning/10 text-warning hover:bg-warning/20 flex items-center justify-center"
              >
                <CreditCard className="w-3.5 h-3.5" />
              </button>
            )}
            <span className="font-bold text-foreground">
              {partial ? (
                <>
                  {sym}{paid.toFixed(2)}
                  <span className="text-xs text-muted-foreground font-medium">
                    {" "}/ {sym}{(expense.amount || 0).toFixed(2)}
                  </span>
                </>
              ) : (
                <>{sym}{(expense.amount || 0).toFixed(2)}</>
              )}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {expense.needs_review && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-warning/15 text-warning">
                <AlertTriangle className="w-2.5 h-2.5" />
                Review
              </span>
            )}
            <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${STATUS_CHIP[status]}`}>
              {STATUS_LABEL[status]}
            </span>
          </div>
          {partial && (
            <p className="text-[10px] text-warning font-medium">
              {sym}{pending.toFixed(2)} pending
            </p>
          )}
          {hasOriginal && (
            <p className="text-[10px] text-muted-foreground">
              ≈ {expense.original_amount.toFixed(2)} {expense.original_currency}
            </p>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {swipeActions.length > 0 ? (
        <SwipeableRow actions={swipeActions}>{content}</SwipeableRow>
      ) : (
        content
      )}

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