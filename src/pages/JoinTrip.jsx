import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Compass,
  Loader2,
  CheckCircle2,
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
  const [step, setStep] = useState("code"); // code | joined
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

  const joinTrip = async (codeVal) => {
    if (!codeVal.trim() || !user) return;
    setLoading(true);
    setError("");
    try {
      const allTrips = await base44.entities.Trip.list();
      const found = allTrips.find(
        (t) => t.invite_code?.toUpperCase() === codeVal.trim().toUpperCase()
      );
      if (!found) {
        setError("No trip found with that code.");
        setLoading(false);
        return;
      }

      const existing = await base44.entities.TripMember.filter({
        trip_id: found.id,
        user_id: user.id,
      });
      const alreadyMember =
        existing.length > 0 &&
        (!existing[0].status || existing[0].status === "claimed");

      if (!alreadyMember) {
        const myName = (user.display_name || user.full_name || "").trim().toLowerCase();
        const myEmail = (user.email || "").trim().toLowerCase();

        const invited = await base44.entities.TripMember.filter({
          trip_id: found.id,
          status: "invited",
        });
        const matched = invited.find((m) => {
          const e = (m.user_email || "").trim().toLowerCase();
          const n = (m.user_name || "").trim().toLowerCase();
          return (myEmail && e === myEmail) || (myName && n === myName);
        });

        if (matched) {
          await base44.entities.TripMember.update(matched.id, {
            status: "claimed",
            user_id: user.id,
            user_email: user.email,
            avatar_url: user.avatar_url || null,
          });
        } else {
          await base44.entities.TripMember.create({
            trip_id: found.id,
            user_id: user.id,
            user_name: user.display_name || user.full_name || user.email,
            user_email: user.email,
            avatar_url: user.avatar_url || null,
            role: "member",
            status: "claimed",
          });
        }
      }

      setStep("joined");
      setTimeout(() => navigate(`/trip/${found.id}`), 1000);
    } catch (e) {
      console.error(e);
      setError("Could not join the trip. Please try again.");
    }
    setLoading(false);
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