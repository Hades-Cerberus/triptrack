import React, { useState } from "react";
import { Receipt, Clock, CreditCard, Pencil, History } from "lucide-react";
import { Image } from "@/components/ui/image";
import { getAmountPaid, getAmountPending, isPartiallyPaid } from "@/lib/splitCalculator";
import RecordPaymentDialog from "@/components/expenses/RecordPaymentDialog";
import MemberAvatar from "@/components/trips/MemberAvatar";

export default function ExpenseItem({
  expense,
  currencySymbol,
  subgroupName,
  currentUserId,
  onEdit,
  onChanged,
  onOptimisticUpdate,
  onShowHistory,
}) {
  const [showPay, setShowPay] = useState(false);
  const sym = currencySymbol || "$";
  const paid = getAmountPaid(expense);
  const pending = getAmountPending(expense);
  const partial = isPartiallyPaid(expense);
  const canEdit = currentUserId && (expense.paid_by === currentUserId);
  const hasOriginal = expense.original_currency && expense.original_amount != null;

  return (
    <>
      <div
        className={`flex items-center gap-3 p-3 rounded-xl bg-card border ${
          partial ? "border-amber-300 bg-amber-50/40" : "border-border"
        }`}
      >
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
              partial ? "bg-amber-100" : "bg-secondary"
            }`}
          >
            {partial ? (
              <Clock className="w-5 h-5 text-amber-600" />
            ) : (
              <Receipt className="w-5 h-5 text-muted-foreground" />
            )}
          </div>
        )}
        <div className="flex-1 min-w-0">
          <p className="font-medium text-foreground truncate">
            {expense.description}
          </p>
          <div className="text-xs text-muted-foreground flex items-center gap-1.5">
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
          {partial ? (
            <>
              <p className="font-bold text-primary">
                {sym}
                {paid.toFixed(2)}
                <span className="text-xs text-amber-600 font-medium">
                  {" "}
                  / {sym}
                  {(expense.amount || 0).toFixed(2)}
                </span>
              </p>
              <p className="text-xs text-amber-600 font-medium">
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
        {onShowHistory && (
          <button
            onClick={() => onShowHistory(expense)}
            aria-label="Edit history"
            className="shrink-0 min-w-[40px] min-h-[40px] p-2 rounded-lg text-muted-foreground hover:bg-secondary flex items-center justify-center"
          >
            <History className="w-4 h-4" />
          </button>
        )}
        {canEdit && onEdit && (
          <button
            onClick={() => onEdit(expense)}
            aria-label="Edit expense"
            className="shrink-0 min-w-[40px] min-h-[40px] p-2 rounded-lg text-muted-foreground hover:bg-secondary flex items-center justify-center"
          >
            <Pencil className="w-4 h-4" />
          </button>
        )}
        {partial && (
          <button
            onClick={() => setShowPay(true)}
            aria-label="Record payment"
            className="shrink-0 min-w-[44px] min-h-[44px] p-2 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 flex items-center justify-center"
          >
            <CreditCard className="w-4 h-4" />
          </button>
        )}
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