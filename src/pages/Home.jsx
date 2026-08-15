import React, { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { Plus, Plane, LogOut, Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import TripCard from "@/components/trips/TripCard";
import CreateTripDialog from "@/components/trips/CreateTripDialog";

export default function Home() {
  const [user, setUser] = useState(null);
  const [trips, setTrips] = useState([]);
  const [memberships, setMemberships] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [showCreate, setShowCreate] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const me = await base44.auth.me();
      setUser(me);
      const myMemberships = await base44.entities.TripMember.filter({
        user_id: me.id,
      });
      setMemberships(myMemberships);
      const tripIds = myMemberships.map((m) => m.trip_id);
      if (tripIds.length) {
        const allTrips = await base44.entities.Trip.list();
        const myTrips = allTrips.filter((t) => tripIds.includes(t.id));
        setTrips(myTrips);
        const allExpenses = await base44.entities.Expense.list();
        const myExpenses = allExpenses.filter((e) => tripIds.includes(e.trip_id));
        setExpenses(myExpenses);
      }
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const getMemberCount = (tripId) =>
    memberships.filter((m) => m.trip_id === tripId).length;

  const getExpenseTotal = (tripId) =>
    expenses
      .filter((e) => e.trip_id === tripId)
      .reduce((sum, e) => sum + (e.amount || 0), 0);

  const handleLogout = async () => {
    await base44.auth.logout();
    window.location.href = "/";
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-md border-b border-border">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center">
              <Compass className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-lg text-foreground leading-none">TripSplitter</h1>
              <p className="text-xs text-muted-foreground">Shared trip expenses</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="p-2 rounded-lg text-muted-foreground hover:bg-secondary"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6">
        {/* Hero */}
        <div className="mb-6 rounded-2xl bg-gradient-to-br from-primary to-accent p-6 text-white">
          <Plane className="w-8 h-8 mb-2 opacity-80" />
          <h2 className="text-2xl font-bold">
            {user ? `Hey, ${(user.full_name || user.email || "").split(" ")[0]}!` : "Welcome!"}
          </h2>
          <p className="text-white/80 text-sm mt-1">
            Track shared expenses, split costs, and keep your trip budget transparent.
          </p>
        </div>

        {/* Actions */}
        <div className="flex gap-3 mb-6">
          <Button
            onClick={() => setShowCreate(true)}
            className="flex-1 rounded-xl"
          >
            <Plus className="w-4 h-4 mr-1" />
            New Trip
          </Button>
          <Link to="/join" className="flex-1">
            <Button variant="outline" className="w-full rounded-xl">
              Join Trip
            </Button>
          </Link>
        </div>

        {/* Trips */}
        <h3 className="font-bold text-foreground mb-3">Your Trips</h3>
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-8 h-8 border-4 border-secondary border-t-primary rounded-full animate-spin" />
          </div>
        ) : trips.length === 0 ? (
          <div className="text-center py-12 rounded-2xl border-2 border-dashed border-border">
            <Compass className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-muted-foreground font-medium">No trips yet</p>
            <p className="text-sm text-muted-foreground mt-1">
              Create a trip or join one with an invite code.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {trips.map((trip) => (
              <TripCard
                key={trip.id}
                trip={trip}
                memberCount={getMemberCount(trip.id)}
                expenseTotal={getExpenseTotal(trip.id)}
              />
            ))}
          </div>
        )}
      </main>

      <CreateTripDialog
        open={showCreate}
        onClose={() => setShowCreate(false)}
        onCreated={() => {
          setShowCreate(false);
          loadData();
        }}
        user={user}
      />
    </div>
  );
}