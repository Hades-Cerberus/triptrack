import React, { useRef, useState } from "react";
import html2canvas from "html2canvas";
import { Download, Image as ImageIcon, Loader2, Users, ArrowRight } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import MemberAvatar from "@/components/trips/MemberAvatar";
import { getPaletteStyle } from "@/lib/tripPalettes";

function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function fileName(trip, suffix) {
  const safe = (trip?.name || "trip").replace(/[^a-z0-9]+/gi, "_").toLowerCase();
  return `${safe}_${suffix}.png`;
}

// Clean, static render of the balances + settlement used only for capture.
function CaptureCard({ trip, result, sym, mode }) {
  const hasSettle = result.transactions && result.transactions.length > 0;
  return (
    <div
      style={getPaletteStyle(trip?.theme_palette)}
      className="bg-background text-foreground"
    >
      {/* Branded header */}
      <div className="bg-gradient-to-br from-primary to-accent text-white px-5 py-4">
        <p className="text-white/80 text-xs uppercase tracking-widest">TripTrack</p>
        <p className="font-bold text-xl leading-tight mt-0.5">{trip?.name || "Trip"}</p>
        {trip?.destination && (
          <p className="text-white/85 text-sm mt-0.5">{trip.destination}</p>
        )}
        <div className="flex items-center gap-4 mt-3">
          <div>
            <p className="text-white/75 text-[10px] uppercase tracking-wide">Total Spent</p>
            <p className="font-bold text-lg">
              {sym}
              {result.total.toFixed(2)}
            </p>
          </div>
          {result.share ? (
            <div>
              <p className="text-white/75 text-[10px] uppercase tracking-wide">Per Person</p>
              <p className="font-bold text-lg">
                {sym}
                {result.share.toFixed(2)}
              </p>
            </div>
          ) : null}
          <div className="ml-auto text-right">
            <p className="text-white/75 text-[10px] uppercase tracking-wide">Method</p>
            <p className="font-semibold text-sm">{result.methodLabel}</p>
          </div>
        </div>
      </div>

      <div className="px-5 py-4 space-y-4">
        {(mode === "balances" || mode === "combined") && (
          <div>
            <p className="font-bold text-foreground mb-2">Member Balances</p>
            <div className="space-y-2">
              {result.perMember.map((pm) => (
                <div
                  key={pm.member.user_id}
                  className="flex items-center gap-3 p-2.5 rounded-lg bg-card border border-border"
                >
                  <MemberAvatar
                    name={pm.member.user_name}
                    avatarUrl={pm.member.avatar_url}
                    className="w-8 h-8"
                    textClassName="text-xs"
                  />
                  <div className="flex-1 min-w-0 pr-2">
                    <p className="font-medium text-foreground text-sm break-words leading-snug">
                      {pm.member.user_name}
                    </p>
                    <p className="text-[11px] text-muted-foreground break-words leading-snug">
                      Paid {sym}
                      {pm.paid.toFixed(2)} · Owes {sym}
                      {pm.owes.toFixed(2)}
                    </p>
                  </div>
                  <span
                    className={`text-sm font-semibold whitespace-nowrap shrink-0 ${
                      pm.balance > 0.01
                        ? "text-success"
                        : pm.balance < -0.01
                        ? "text-foreground"
                        : "text-muted-foreground"
                    }`}
                  >
                    {pm.balance > 0.01
                      ? `+${sym}${pm.balance.toFixed(2)}`
                      : pm.balance < -0.01
                      ? `${sym}${pm.balance.toFixed(2)}`
                      : "Settled"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {(mode === "settlement" || mode === "combined") && hasSettle && (
          <div>
            <p className="font-bold text-foreground mb-2">Settlement Plan</p>
            <div className="space-y-2">
              {result.transactions.map((t, i) => (
                <div
                  key={i}
                  className="p-2.5 rounded-lg bg-accent/10 border border-accent/20"
                >
                  <div className="flex items-center gap-2">
                    <MemberAvatar
                      name={t.from.user_name}
                      avatarUrl={t.from.avatar_url}
                      className="w-7 h-7 shrink-0"
                      textClassName="text-[10px]"
                    />
                    <span className="font-medium text-foreground text-sm break-words leading-snug flex-1 min-w-0">
                      {t.from.user_name}
                    </span>
                    <ArrowRight className="w-4 h-4 text-accent shrink-0" />
                    <MemberAvatar
                      name={t.to.user_name}
                      avatarUrl={t.to.avatar_url}
                      className="w-7 h-7 shrink-0"
                      textClassName="text-[10px]"
                    />
                    <span className="font-medium text-foreground text-sm break-words leading-snug flex-1 min-w-0">
                      {t.to.user_name}
                    </span>
                  </div>
                  <div className="text-right mt-1.5">
                    <span className="font-bold text-accent text-sm whitespace-nowrap">
                      {sym}
                      {t.amount.toFixed(2)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="px-5 pb-3 pt-1 text-right">
        <p className="text-[10px] text-muted-foreground">
          Generated {new Date().toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" })}
        </p>
      </div>
    </div>
  );
}

export default function BalanceImageExport({ trip, result, sym }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(null); // null | 'balances' | 'settlement' | 'combined'
  const captureRef = useRef(null);

  const hasSettle = result.transactions && result.transactions.length > 0;

  const runCapture = async (mode) => {
    setBusy(mode);
    setOpen(false);
    // allow sheet close + render
    await new Promise((r) => setTimeout(r, 60));
    try {
      const node = captureRef.current;
      if (!node) return;
      const canvas = await html2canvas(node, {
        backgroundColor: "#ffffff",
        scale: 2,
        useCORS: true,
        logging: false,
      });
      await new Promise((resolve) => {
        canvas.toBlob((blob) => {
          if (!blob) return resolve();
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = fileName(trip, mode === "combined" ? "summary" : mode);
          a.click();
          URL.revokeObjectURL(url);
          resolve();
        }, "image/png");
      });
    } catch (e) {
      console.error("Image export failed", e);
    } finally {
      setBusy(null);
    }
  };

  const options = [
    {
      mode: "balances",
      icon: Users,
      title: "Member Balances",
      desc: "Who paid, owes, and net balance.",
    },
    {
      mode: "settlement",
      icon: ArrowRight,
      title: "Settlement Plan",
      desc: "Minimized transactions to settle up.",
      disabled: !hasSettle,
    },
    {
      mode: "combined",
      icon: ImageIcon,
      title: "Combined",
      desc: "Balances + settlement in one image.",
      disabled: !hasSettle,
    },
  ];

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        disabled={busy}
        aria-label="Export as image"
        className="shrink-0 h-8 px-3 text-xs gap-1.5 text-primary border-primary/30 hover:bg-primary/10"
      >
        {busy ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <Download className="w-3.5 h-3.5" />
        )}
        Export
      </Button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl">
          <SheetHeader>
            <SheetTitle>Export as image</SheetTitle>
            <SheetDescription>
              Download a PNG snapshot of this trip's balances.
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-2 mt-2">
            {options.map((opt) => (
              <button
                key={opt.mode}
                type="button"
                disabled={opt.disabled || !!busy}
                onClick={() => runCapture(opt.mode)}
                className="w-full flex items-center gap-3 p-3 rounded-xl border border-border hover:border-primary hover:bg-primary/5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-left"
              >
                <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <opt.icon className="w-4 h-4 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-foreground text-sm">{opt.title}</p>
                  <p className="text-xs text-muted-foreground">{opt.desc}</p>
                </div>
                {busy === opt.mode && (
                  <Loader2 className="w-4 h-4 animate-spin text-primary" />
                )}
              </button>
            ))}
            {!hasSettle && (
              <p className="text-xs text-muted-foreground text-center pt-1">
                Settlement options are hidden — everyone is already settled up.
              </p>
            )}
          </div>
        </SheetContent>
      </Sheet>

      {/* Off-screen render-only node used for capture */}
      <div
        aria-hidden
        style={{ position: "fixed", left: "-10000px", top: 0, width: 520, pointerEvents: "none" }}
      >
        <div ref={captureRef} style={{ width: 520 }}>
          <CaptureCard trip={trip} result={result} sym={sym} mode={busy || "combined"} />
        </div>
      </div>
    </>
  );
}