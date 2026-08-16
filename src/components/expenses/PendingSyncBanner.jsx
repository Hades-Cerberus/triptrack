import React from "react";
import { CloudOff, RefreshCw } from "lucide-react";

export default function PendingSyncBanner({ count, processing, onRetry }) {
  if (!count) return null;
  return (
    <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm">
      <CloudOff className="w-4 h-4 shrink-0" />
      <span className="flex-1">
        {processing
          ? "Syncing pending expenses…"
          : `${count} expense${count > 1 ? "s" : ""} waiting to sync`}
      </span>
      {!processing && (
        <button
          onClick={onRetry}
          className="flex items-center gap-1 font-semibold text-amber-700 hover:text-amber-900"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Retry
        </button>
      )}
    </div>
  );
}