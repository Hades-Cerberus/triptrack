import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Compass, Loader2, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { base44 } from "@/api/base44Client";

export default function JoinTrip() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [code, setCode] = useState(searchParams.get("code") || "");
  const [user, setUser] = useState(null);
  const [trip, setTrip] = useState(null);
  const [loading, setLoading] = useState(false);
  const [joined, setJoined] = useState(false);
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

  const lookupTrip = async (codeVal) => {
    if (!codeVal.trim()) return;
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
      } else {
        setTrip(found);
      }
    } catch (e) {
      setError("Something went wrong.");
    }
    setLoading(false);
  };

  const handleJoin = async () => {
    if (!trip || !user) return;
    setLoading(true);
    try {
      const existing = await base44.entities.TripMember.filter({
        trip_id: trip.id,
        user_id: user.id,
      });
      if (existing.length === 0) {
        await base44.entities.TripMember.create({
          trip_id: trip.id,
          user_id: user.id,
          user_name: user.full_name || user.email,
          user_email: user.email,
          role: "member",
        });
      }
      setJoined(true);
      setTimeout(() => navigate(`/trip/${trip.id}`), 1200);
    } catch (e) {
      setError("Could not join trip.");
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-md border-b border-border">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center gap-3">
          <button
            onClick={() => navigate("/")}
            className="p-2 -ml-2 rounded-lg hover:bg-secondary"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="font-bold text-lg text-foreground">Join a Trip</h1>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-accent flex items-center justify-center mx-auto mb-4">
            <Compass className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-2xl font-bold text-foreground">Got an invite code?</h2>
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

          {trip && !joined && (
            <div className="p-4 rounded-xl bg-card border border-border">
              <p className="text-sm text-muted-foreground">Found trip:</p>
              <p className="font-bold text-lg text-foreground">{trip.name}</p>
              {trip.destination && (
                <p className="text-sm text-muted-foreground">{trip.destination}</p>
              )}
            </div>
          )}

          {joined && (
            <div className="p-6 rounded-xl bg-green-50 border border-green-200 text-center">
              <CheckCircle2 className="w-10 h-10 text-green-600 mx-auto mb-2" />
              <p className="font-bold text-green-700">Joined successfully!</p>
              <p className="text-sm text-green-600">Taking you to the trip...</p>
            </div>
          )}

          {!trip && !joined && (
            <Button
              onClick={() => lookupTrip(code)}
              disabled={loading || !code.trim()}
              className="w-full rounded-xl h-12"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Find Trip"}
            </Button>
          )}

          {trip && !joined && (
            <Button
              onClick={handleJoin}
              disabled={loading}
              className="w-full rounded-xl h-12"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : `Join "${trip.name}"`}
            </Button>
          )}
        </div>
      </main>
    </div>
  );
}