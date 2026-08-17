import React, { useState, useEffect } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import {
  Loader2,
  Eye,
  Compass,
  ArrowRight,
  TrendingUp,
  TrendingDown,
  Users,
  Lock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import MemberAvatar from "@/components/trips/MemberAvatar";
import LineArtFooter from "@/components/layout/LineArtFooter";

export default function ShareView() {
  const [params] = useSearchParams();
  const initialCode = (params.get("code") || "").toUpperCase();
  const [code, setCode] = useState(initialCode);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(!!initialCode);

  const load = async (c) => {
    if (!c.trim()) return;
    setLoading(true);
    setError("");
    try {
      const res = await base44.functions.invoke("getTripShareView", { code: c.trim().toUpperCase() });
      setData(res.data);
    } catch (e) {
      setError(e?.response?.data?.error || "Invalid invite code.");
      setData(null);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (initialCode) load(initialCode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sym = data?.trip?.currency_symbol || "$";

  return (
    <div className="min-h-screen bg-background">
      <header
        className="sticky top-0 z-10 bg-background/80 backdrop-blur-md border-b border-border"
        style={{ paddingTop: "env(safe-area-inset-top)" }}
      >
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center">
            <Compass className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-lg text-foreground leading-none">Trip Track</h1>
            <p className="text-xs text-muted-foreground">Read-only trip view</p>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6 pb-20">
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : !data ? (
          <div className="max-w-sm mx-auto mt-8 space-y-4">
            <div className="text-center">
              <Lock className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
              <h2 className="font-bold text-foreground">Enter the invite code</h2>
              <p className="text-sm text-muted-foreground mt-1">
                Ask the trip admin for the 6-character code to view balances.
              </p>
            </div>
            <div>
              <Label htmlFor="share-code">Invite Code</Label>
              <Input
                id="share-code"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="ABC123"
                className="text-center text-lg tracking-widest font-mono"
                onKeyDown={(e) => e.key === "Enter" && load(code)}
              />
            </div>
            {error && <p className="text-sm text-destructive text-center">{error}</p>}
            <Button onClick={() => load(code)} disabled={!code.trim()} className="w-full rounded-xl">
              View Trip
            </Button>
            <p className="text-xs text-muted-foreground text-center">
              This is a private, read-only summary. No account needed.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="rounded-2xl bg-gradient-to-br from-primary to-accent p-5 text-white">
              <p className="text-white/80 text-xs uppercase tracking-wide">{data.trip.destination || "Trip"}</p>
              <h2 className="text-2xl font-bold">{data.trip.name}</h2>
              <p className="text-3xl font-bold mt-3">
                {sym}
                {data.total.toFixed(2)}{" "}
                <span className="text-sm font-normal text-white/80">{data.trip.currency}</span>
              </p>
              {data.pendingTotal > 0.01 && (
                <p className="text-sm text-amber-300 font-medium mt-1">
                  {sym}
                  {data.pendingTotal.toFixed(2)} still pending
                </p>
              )}
              <div className="flex items-center gap-4 mt-2 text-sm text-white/90">
                <span className="flex items-center gap-1">
                  <Users className="w-3.5 h-3.5" />
                  {data.members.length} members
                </span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-secondary/50 border border-border text-sm text-muted-foreground flex items-center gap-2">
              <Eye className="w-4 h-4 shrink-0" />
              Read-only view. To add or edit expenses, ask the admin to share the join code.
            </div>

            <div>
              <h3 className="font-bold text-foreground mb-2">Member Balances</h3>
              <div className="space-y-2">
                {data.members.map((m, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-3 p-3 rounded-xl bg-card border border-border"
                  >
                    <MemberAvatar name={m.name} avatarUrl={m.avatar_url} className="w-9 h-9" textClassName="text-sm" />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-foreground truncate">{m.name}</p>
                      <p className="text-xs text-muted-foreground">
                        Paid {sym}{m.paid.toFixed(2)} · Share {sym}{m.owes.toFixed(2)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      {m.balance > 0.01 ? (
                        <span className="flex items-center gap-1 text-green-600 font-semibold text-sm">
                          <TrendingUp className="w-3.5 h-3.5" />
                          +{sym}{m.balance.toFixed(2)}
                        </span>
                      ) : m.balance < -0.01 ? (
                        <span className="flex items-center gap-1 text-red-500 font-semibold text-sm">
                          <TrendingDown className="w-3.5 h-3.5" />
                          {sym}{m.balance.toFixed(2)}
                        </span>
                      ) : (
                        <span className="text-muted-foreground text-sm font-medium">Settled</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {data.transactions.length > 0 && (
              <div>
                <h3 className="font-bold text-foreground mb-2">Settlement Plan</h3>
                <div className="space-y-2">
                  {data.transactions.map((t, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-2 p-3 rounded-xl bg-accent/10 border border-accent/20"
                    >
                      <span className="font-medium text-foreground text-sm">{t.from}</span>
                      <ArrowRight className="w-4 h-4 text-accent" />
                      <span className="font-medium text-foreground text-sm">{t.to}</span>
                      <span className="ml-auto font-bold text-accent">
                        {sym}{t.amount.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="text-center pt-4">
              <Link to="/login">
                <Button variant="outline" className="rounded-xl">
                  Open Trip Track
                </Button>
              </Link>
            </div>
          </div>
        )}
      </main>
      <LineArtFooter />
    </div>
  );
}