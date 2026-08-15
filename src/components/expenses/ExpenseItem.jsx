import React from "react";
import { Receipt } from "lucide-react";
import { Image } from "@/components/ui/image";

export default function ExpenseItem({ expense, currencySymbol, subgroupName }) {
  return (
    <div className="flex items-center gap-3 p-3 rounded-xl bg-card border border-border">
      {expense.receipt_url ? (
        <Image
          src={expense.receipt_url}
          alt="Receipt"
          className="w-12 h-12 rounded-lg object-cover shrink-0"
          fittingType="fill"
        />
      ) : (
        <div className="w-12 h-12 rounded-lg bg-secondary flex items-center justify-center shrink-0">
          <Receipt className="w-5 h-5 text-muted-foreground" />
        </div>
      )}
      <div className="flex-1 min-w-0">
        <p className="font-medium text-foreground truncate">{expense.description}</p>
        <p className="text-xs text-muted-foreground">
          {expense.paid_by_name}
          {subgroupName ? ` · ${subgroupName}` : ""}
        </p>
      </div>
      <div className="text-right shrink-0">
        <p className="font-bold text-primary">
          {currencySymbol}
          {(expense.amount || 0).toFixed(2)}
        </p>
        {expense.date && (
          <p className="text-xs text-muted-foreground">
            {new Date(expense.date).toLocaleDateString("en", { month: "short", day: "numeric" })}
          </p>
        )}
      </div>
    </div>
  );
}