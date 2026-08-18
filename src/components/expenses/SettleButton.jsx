import React, { useState } from "react";
import { Wallet, Check, Loader2 } from "lucide-react";
import { buildUpiLink, openUpi } from "@/lib/upi";
import { useToast } from "@/components/ui/use-toast";
import { base44 } from "@/api/base44Client";

// SettleButton: opens a UPI deep link to pay `to` member, then records a settlement.
// onSettled callback lets the parent refresh balances.
export default function SettleButton({ from, to, amount, currencySymbol, creditorVpa, onSettled }) {
  const [settling, setSettling] = useState(false);
  const [done, setDone] = useState(false);
  const { toast } = useToast();
  const sym = currencySymbol || "$";

  const handleSettle = async () => {
    setSettling(true);
    if (creditorVpa) {
      const link = buildUpiLink({
        vpa: creditorVpa,
        name: to?.user_name,
        amount,
        note: "TripTrack settle",
      });
      openUpi(link);
      // Give the UPI app a moment, then record settlement.
      setTimeout(async () => {
        try {
          if (onSettled) await onSettled();
          setDone(true);
          toast({ title: "Marked as settled" });
        } catch (e) {
          console.error(e);
        }
        setSettling(false);
      }, 800);
    } else {
      // No UPI ID (e.g. a no-signup guest) — settle outside the app, just mark paid.
      try {
        if (onSettled) await onSettled();
        setDone(true);
        toast({
          title: "Marked as settled",
          description: `Settle ${sym}${amount.toFixed(2)} with ${to?.user_name || "them"} outside the app.`,
        });
      } catch (e) {
        console.error(e);
      }
      setSettling(false);
    }
  };

  if (done) {
    return (
      <span className="flex items-center gap-1 text-green-600 text-xs font-medium">
        <Check className="w-3.5 h-3.5" /> Settled
      </span>
    );
  }

  return (
    <button
      onClick={handleSettle}
      disabled={settling}
      className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary text-primary-foreground text-xs font-semibold disabled:opacity-60 hover:opacity-90 transition-opacity"
    >
      {settling ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wallet className="w-3.5 h-3.5" />}
      {creditorVpa ? `Settle ${sym}${amount.toFixed(2)}` : `Mark paid ${sym}${amount.toFixed(2)}`}
    </button>
  );
}