import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Compass,
  Loader2,
  CheckCircle2,
  UserPlus,
  Mail,
  Search,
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
  const [trip, setTrip] = useState(null);
  const [pending, setPending] = useState([]);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState("code"); // code | claim | requested | joined
  const [error, setError] = useState("");
  const [matchName, setMatchName] = useState("");
  const [matchEmail, setMatchEmail] = useState("");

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

  const lookupTrip = async (codeVal) => {
    if (!codeVal.trim() || !user) return;
    setLoading(true);
    setError("");
    setTrip(null);
    try {
      const allTrips = await base44.entities.Trip.list();
      const found = allTrips.find(
        (t) => t.invite_code?.toUpperCase() === codeVal.trim().toUpperCase()
      );
      if (!found) {
        setError("No trip found with that code.");
        setStep("code");
      } else {
        setTrip(found);
        const existing = await base44.entities.TripMember.filter({
          trip_id: found.id,
          user_id: user.id,
        });
        if (
          existing.length > 0 &&
          (!existing[0].status || existing[0].status === "claimed")
        ) {
          setStep("joined");
          setTimeout(() => navigate(`/trip/${found.id}`), 1000);
        } else {
          const allMembers = await base44.entities.TripMember.filter({
            trip_id: found.id,
          });
          const unclaimed = allMembers.filter(
            (m) => m.status === "pending" || m.status === "invited"
          );
          setPending(unclaimed);
          setStep("claim");
        }
      }
    } catch (e) {
      setError("Something went wrong.");
    }
    setLoading(false);
  };

  const claimMember = async (m) => {
    setLoading(true);
    setError("");
    try {
      await base44.entities.TripMember.update(m.id, {
        user_id: user.id,
        user_name: user.display_name || user.full_name || user.email,
        user_email: user.email,
        avatar_url: user.avatar_url || null,
        status: "claimed",
      });
      setStep("joined");
      setTimeout(() => navigate(`/trip/${trip.id}`), 1200);
    } catch (e) {
      setError("Could not claim your spot.");
    }
    setLoading(false);
  };

  const handleMatch = async () => {
    const name = matchName.trim().toLowerCase();
    const email = matchEmail.trim().toLowerCase();
    const match = pending.find((m) => {
      const mName = (m.user_name || "").toLowerCase();
      const mEmail = (m.user_email || "").toLowerCase();
      return (
        (email && mEmail === email) || (name && mName === name)
      );
    });
    if (match) {
      claimMember(match);
    } else {
      setError("No matching pre-added member found. You can request to join instead.");
    }
  };

  const requestToJoin = async () => {
    if (!trip || !user) return;
    setLoading(true);
    setError("");
    try {
      await base44.entities.JoinRequest.create({
        trip_id: trip.id,
        name: matchName.trim() || user.display_name || user.full_name || user.email,
        email: matchEmail.trim() || user.email,
        user_id: user.id,
        status: "requested",
      });
      setStep("requested");
    } catch (e) {
      setError("Could not submit request.");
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
                Enter the code your friend shared to join their trip.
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
                    setTrip(null);
                    setError("");
                  }}
                  placeholder="ABC123"
                  className="text-center text-lg font-mono tracking-widest uppercase"
                  onKeyDown={(e) => e.key === "Enter" && lookupTrip(code)}
                />
              </div>
              {error && (
                <p className="text-sm text-destructive text-center">{error}</p>
              )}
              <Button
                onClick={() => lookupTrip(code)}
                disabled={loading || !code.trim() || !user}
                className="w-full rounded-xl h-12"
              >
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  "Find Trip"
                )}
              </Button>
            </div>
          </>
        )}

        {step === "claim" && trip && (
          <div className="space-y-6">
            <div className="text-center">
              <h2 className="text-2xl font-bold text-foreground">{trip.name}</h2>
              {trip.destination && (
                <p className="text-muted-foreground">{trip.destination}</p>
              )}
            </div>

            {pending.length > 0 ? (
              <>
                <div>
                  <p className="text-sm font-medium text-foreground mb-1">
                    Are you one of these people?
                  </p>
                  <p className="text-xs text-muted-foreground mb-3">
                    Tap your name to claim your spot and create your profile.
                  </p>
                  <div className="space-y-2">
                    {pending.map((m) => (
                      <button
                        key={m.id}
                        onClick={() => claimMember(m)}
                        disabled={loading}
                        className="w-full flex items-center gap-3 p-3 rounded-xl bg-card border-2 border-border hover:border-primary transition-colors disabled:opacity-50 text-left"
                      >
                        <div className="w-10 h-10 rounded-full border-2 border-dashed border-primary/40 flex items-center justify-center text-primary">
                          <UserPlus className="w-5 h-5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-foreground">{m.user_name}</p>
                          {m.user_email && (
                            <p className="text-xs text-muted-foreground truncate">
                              {m.user_email}
                            </p>
                          )}
                        </div>
                        {m.status === "invited" && (
                          <span className="text-xs text-accent bg-accent/10 px-2 py-1 rounded-full">
                            Approved
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-border" />
                  </div>
                  <div className="relative flex justify-center">
                    <span className="bg-background px-3 text-xs text-muted-foreground">
                      or match by name / email
                    </span>
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <Label htmlFor="mname">Your name</Label>
                    <Input
                      id="mname"
                      value={matchName}
                      onChange={(e) => setMatchName(e.target.value)}
                      placeholder="Enter your name"
                    />
                  </div>
                  <div>
                    <Label htmlFor="memail">Your email (optional)</Label>
                    <Input
                      id="memail"
                      value={matchEmail}
                      onChange={(e) => setMatchEmail(e.target.value)}
                      placeholder="Enter your email"
                    />
                  </div>
                  {error && (
                    <p className="text-sm text-destructive text-center">{error}</p>
                  )}
                  <Button
                    onClick={handleMatch}
                    disabled={loading || !matchName.trim()}
                    variant="outline"
                    className="w-full rounded-xl"
                  >
                    {loading ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <Search className="w-4 h-4" />
                    )}{" "}
                    Match &amp; Claim
                  </Button>
                </div>

                <div className="text-center">
                  <button
                    onClick={requestToJoin}
                    disabled={loading}
                    className="text-sm text-muted-foreground underline hover:text-foreground"
                  >
                    None of these — request to join
                  </button>
                </div>
              </>
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-secondary/50 border border-border text-center">
                  <Mail className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">
                    No one has pre-added you to this trip yet.
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    You can request to join — an admin or co-admin will approve
                    you.
                  </p>
                </div>
                <div className="space-y-3">
                  <div>
                    <Label htmlFor="rname">Your name</Label>
                    <Input
                      id="rname"
                      value={matchName}
                      onChange={(e) => setMatchName(e.target.value)}
                      placeholder="Enter your name"
                    />
                  </div>
                  <div>
                    <Label htmlFor="remail">Your email (optional)</Label>
                    <Input
                      id="remail"
                      value={matchEmail}
                      onChange={(e) => setMatchEmail(e.target.value)}
                      placeholder="Enter your email"
                    />
                  </div>
                  {error && (
                    <p className="text-sm text-destructive text-center">{error}</p>
                  )}
                  <Button
                    onClick={requestToJoin}
                    disabled={loading || !matchName.trim()}
                    className="w-full rounded-xl h-12"
                  >
                    {loading ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      "Request to Join"
                    )}
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {step === "requested" && (
          <div className="p-6 rounded-xl bg-accent/5 border border-accent/20 text-center">
            <Mail className="w-10 h-10 text-accent mx-auto mb-2" />
            <p className="font-bold text-foreground">Request sent!</p>
            <p className="text-sm text-muted-foreground mt-1">
              An admin or co-admin will review your request. You'll be able to
              join once approved.
            </p>
            <Button onClick={() => navigate("/")} variant="outline" className="mt-4">
              Back Home
            </Button>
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