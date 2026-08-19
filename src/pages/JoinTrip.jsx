import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Compass,
  Loader2,
  CheckCircle2,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import LineArtFooter from "@/components/layout/LineArtFooter";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { base44 } from "@/api/base44Client";

export default function JoinTrip() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [code, setCode] = useState(searchParams.get("code") || "");
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState("code"); // code | confirm_merge | joined
  const [mergeCandidate, setMergeCandidate] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const me = await base44.auth.me();
        setUser(me);
      } catch (e) {
        console.error(e);
      }
    })();
  }, []);

  const joinTrip = async (codeVal, opts = {}) => {
    if (!codeVal.trim() || !user) return;
    setLoading(true);
    setError("");
    try {
      const res = await base44.functions.invoke("joinTrip", {
        code: codeVal.trim(),
        skip_guest_match: !!opts.skip_guest_match,
      });
      if (res.status >= 400) {
        setError(res.data?.error || "Could not join the trip. Please try again.");
        setLoading(false);
        return;
      }
      if (res.data?.merge_candidate) {
        setMergeCandidate({
          trip_id: res.data.trip_id,
          guest_member_id: res.data.guest_member_id,
          guest_name: res.data.guest_name,
        });
        setStep("confirm_merge");
        setLoading(false);
        return;
      }
      const tripId = res.data.trip_id;
      setStep("joined");
      setTimeout(() => navigate(`/trip/${tripId}`), 1000);
    } catch (e) {
      console.error(e);
      setError("Could not join the trip. Please try again.");
    }
    setLoading(false);
  };

  const confirmMerge = async () => {
    if (!mergeCandidate) return;
    setLoading(true);
    setError("");
    try {
      const res = await base44.functions.invoke("mergeGuestMember", {
        trip_id: mergeCandidate.trip_id,
        guest_member_id: mergeCandidate.guest_member_id,
      });
      if (res.status >= 400) {
        setError(res.data?.error || "Could not merge. Please try again.");
        setLoading(false);
        return;
      }
      const tripId = mergeCandidate.trip_id;
      setStep("joined");
      setTimeout(() => navigate(`/trip/${tripId}`), 1000);
    } catch (e) {
      console.error(e);
      setError("Could not merge. Please try again.");
    }
    setLoading(false);
  };

  const declineMerge = () => {
    const c = code;
    setMergeCandidate(null);
    setStep("code");
    joinTrip(c, { skip_guest_match: true });
  };

  return (
    <div className="min-h-screen bg-background">
      <header
        className="sticky top-0 z-10 bg-background/80 backdrop-blur-md border-b border-border"
        style={{ paddingTop: "env(safe-area-inset-top)" }}
      >
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center gap-3">
          <button
            onClick={() => navigate("/")}
            aria-label="Back to home"
            className="min-w-[44px] min-h-[44px] p-2 -ml-2 rounded-lg hover:bg-secondary flex items-center justify-center"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="font-bold text-lg text-foreground">Join a Trip</h1>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-8 pb-20">
        {step === "code" && (
          <>
            <div className="text-center mb-8">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-accent flex items-center justify-center mx-auto mb-4">
                <Compass className="w-8 h-8 text-white" />
              </div>
              <h2 className="text-2xl font-bold text-foreground">
                Got an invite code?
              </h2>
              <p className="text-muted-foreground mt-1">
                Enter the code your friend shared to join the trip instantly.
              </p>
            </div>
            <div className="space-y-4">
              <div>
                <Label htmlFor="code">Invite Code</Label>
                <Input
                  id="code"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value.toUpperCase());
                    setError("");
                  }}
                  placeholder="ABC123"
                  className="text-center text-lg font-mono tracking-widest uppercase"
                  onKeyDown={(e) => e.key === "Enter" && joinTrip(code)}
                />
              </div>
              {error && (
                <p className="text-sm text-destructive text-center">{error}</p>
              )}
              <Button
                onClick={() => joinTrip(code)}
                disabled={loading || !code.trim() || !user}
                className="w-full rounded-xl h-12"
              >
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  "Join Trip"
                )}
              </Button>
            </div>
          </>
        )}

        {step === "confirm_merge" && mergeCandidate && (
          <div className="p-6 rounded-xl bg-secondary border border-border text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
              <UserCheck className="w-7 h-7 text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground">Is this you?</h2>
              <p className="text-sm text-muted-foreground mt-1">
                Someone named{" "}
                <span className="font-semibold text-foreground">
                  {mergeCandidate.guest_name}
                </span>{" "}
                is already on this trip as a guest. Merging keeps their expenses
                and balances under your account.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <Button
                onClick={confirmMerge}
                disabled={loading}
                className="w-full rounded-xl h-11"
              >
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  "Yes, that's me — merge"
                )}
              </Button>
              <Button
                onClick={declineMerge}
                disabled={loading}
                variant="outline"
                className="w-full rounded-xl h-11"
              >
                No, I'm someone else
              </Button>
            </div>
            {error && (
              <p className="text-sm text-destructive text-center">{error}</p>
            )}
          </div>
        )}

        {step === "joined" && (
          <div className="p-6 rounded-xl bg-green-50 border border-green-200 text-center">
            <CheckCircle2 className="w-10 h-10 text-green-600 mx-auto mb-2" />
            <p className="font-bold text-green-700">Joined successfully!</p>
            <p className="text-sm text-green-600">Taking you to the trip...</p>
          </div>
        )}
      </main>
      <LineArtFooter />
    </div>
  );
}