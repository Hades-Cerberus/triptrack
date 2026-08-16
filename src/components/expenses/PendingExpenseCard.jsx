import React from "react";
import { RefreshCw } from "lucide-react";
import MemberAvatar from "@/components/trips/MemberAvatar";

export default function PendingExpenseCard({ data, sym }) {
  return (
    <div className="flex items-center gap-3 p-3 rounded-xl bg-card border border-amber-300/60 relative overflow-hidden">
      <div className="absolute left-0 top-0 bottom-0 w-1 bg-amber-400" />
      <div className="w-12 h-12 rounded-lg bg-amber-100 flex items-center justify-center shrink-0">
        <RefreshCw className="w-5 h-5 text-amber-600 animate-spin" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-medium text-foreground truncate">{data.description}</p>
        <p className="text-xs text-muted-foreground flex items-center gap-1">
          <MemberAvatar
            name={data.paid_by_name}
            avatarUrl={data.paid_by_avatar_url}
            className="w-5 h-5"
            textClassName="text-[10px]"
          />
          {data.paid_by_name} · pending sync
        </p>
      </div>
      <div className="text-right shrink-0">
        <p className="font-bold text-amber-600">
          {sym}
          {(data.amount || 0).toFixed(2)}
        </p>
        <p className="text-xs text-amber-500 font-medium">Saving…</p>
      </div>
    </div>
  );
}