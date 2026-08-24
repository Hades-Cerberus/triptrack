import React, { useState, useEffect, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus, Plane, LogOut, Compass, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import { Image } from "@/components/ui/image";
import TripCard from "@/components/trips/TripCard";
import CreateTripDialog from "@/components/trips/CreateTripDialog";
import EditTripDialog from "@/components/trips/EditTripDialog";
import LineArtFooter from "@/components/layout/LineArtFooter";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { isActive } from "@/lib/splitCalculator";
import MemberAvatar from "@/components/trips/MemberAvatar";

export default function Home() {
  const [user, setUser] = useState(null);
  const [trips, setTrips] = useState([]);
  const [memberships, setMemberships] = useState([]);
  const [tripMembers, setTripMembers] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [showCreate, setShowCreate] = useState(false);
  const [editingTrip, setEditingTrip] = useState(null);
  const [loading, setLoading] = useState(true);
  const [ious, setIous] = useState([]);
  const navigate = useNavigate();

  const loadData = useCallback(async () => {
    try {
      const me = await base44.auth.me();
      setUser(me);
      const myMemberships = await base44.entities.TripMember.filter({
        user_id: me.id,
      });
      setMemberships(myMemberships);
      const tripIds = myMemberships.map((m) => m.trip_id);
      let myTrips = [];
      if (tripIds.length) {
        const allTrips = await base44.entities.Trip.list();
        myTrips = allTrips.filter(
          (t) => tripIds.includes(t.id) && isActive(t)
        );
      }
      // Seed the demo trip on first visit if missing.
      const hasDemo = myTrips.some((t) => t.is_demo);
      if (!hasDemo) {
        try {
          const res = await base44.functions.invoke("seedDemoTrip", {});
          if (res.status < 400 && res.data?.trip) {
            const updatedMemberships = await base44.entities.TripMember.filter({
              user_id: me.id,
            });
            setMemberships(updatedMemberships);
            const allTrips2 = await base44.entities.Trip.list();
            const updatedIds = updatedMemberships.map((m) => m.trip_id);
            myTrips = allTrips2.filter(
              (t) => updatedIds.includes(t.id) && isActive(t)
            );
          }
        } catch (e) {
          console.error(e);
        }
      }
      setTrips(myTrips);
      const activeTripIds = myTrips.map((t) => t.id);
      if (activeTripIds.length) {
        const allExpenses = await base44.entities.Expense.list();
        const myExpenses = allExpenses.filter(
          (e) => activeTripIds.includes(e.trip_id) && isActive(e)
        );
        setExpenses(myExpenses);
        const allMembers = await base44.entities.TripMember.list();
        setTripMembers(allMembers.filter((m) => activeTripIds.includes(m.trip_id)));
      }
      try {
        const myIous = await base44.entities.IOU.list();
        setIous(myIous);
      } catch (e) {
        console.error(e);
      }
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const { pull, refreshing, onTouchStart, onTouchMove, onTouchEnd } =
    usePullToRefresh(loadData);

  const getMemberCount = (tripId) =>
    tripMembers.filter(
      (m) => m.trip_id === tripId && (!m.status || m.status === "claimed")
    ).length;

  const getExpenseTotal = (tripId) =>
    expenses
      .filter((e) => e.trip_id === tripId)
      .reduce((sum, e) => sum + (e.amount || 0), 0);

  const handleLogout = async () => {
    await base44.auth.logout();
    window.location.href = "/";
  };

  const handleEditTrip = (trip) => setEditingTrip(trip);

  const handleDeleteTrip = async (trip) => {
    if (
      !window.confirm(
        `Delete "${trip.name}"? It will move to trash and can be restored later.`
      )
    )
      return;
    try {
      const res = await base44.functions.invoke("deleteTrip", { trip_id: trip.id });
      if (res.status >= 400) throw new Error(res.data?.error || "Failed");
      loadData();
    } catch (e) {
      console.error(e);
    }
  };

  const handleLeaveTrip = async (trip) => {
    const myMembership = memberships.find((m) => m.trip_id === trip.id);
    if (!myMembership) return;
    try {
      const allMembers = await base44.entities.TripMember.filter({
        trip_id: trip.id,
      });
      const admins = allMembers.filter(
        (m) => m.role === "admin" && (!m.status || m.status === "claimed")
      );
      if (myMembership.role === "admin" && admins.length <= 1) {
        window.alert(
          "You're the only admin. Promote someone else before leaving."
        );
        return;
      }
      if (!window.confirm(`Leave "${trip.name}"?`)) return;
      await base44.entities.TripMember.delete(myMembership.id);
      loadData();
    } catch (e) {
      console.error(e);
    }
  };

  const demoTrips = trips.filter((t) => t.is_demo);
  const realTrips = trips.filter((t) => !t.is_demo);

  return (
    <div
      className="min-h-screen bg-background"
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
    >
      {/* Pull-to-refresh indicator */}
      <div
        className="flex items-center justify-center overflow-hidden"
        style={{ height: refreshing ? 48 : pull }}
      >
        {(refreshing || pull > 10) && (
          <Loader2 className="w-5 h-5 text-primary animate-spin" />
        )}
      </div>
      {/* Header */}
      <header
        className="sticky top-0 z-10 bg-background/80 backdrop-blur-md border-b border-border"
        style={{ paddingTop: "env(safe-area-inset-top)" }}
      >
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center">
              <Compass className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-lg text-foreground leading-none">Trip Track</h1>
              <p className="text-xs text-muted-foreground">Shared trip expenses</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/profile"
              aria-label="Profile"
              className="w-11 h-11 rounded-full overflow-hidden bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white font-bold text-sm"
            >
              {user?.avatar_url ? (
                <Image
                  src={user.avatar_url}
                  alt="Profile"
                  className="w-full h-full object-cover"
                  fittingType="fill"
                />
              ) : (
                (user?.display_name || user?.full_name || user?.email || "?")
                  .charAt(0)
                  .toUpperCase()
              )}
            </Link>
            <button
              onClick={handleLogout}
              aria-label="Log out"
              className="min-w-[44px] min-h-[44px] p-2 rounded-lg text-muted-foreground hover:bg-secondary flex items-center justify-center"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6 pb-20">
        {/* Hero */}
        <div className="mb-6 rounded-2xl bg-gradient-to-br from-primary to-accent p-6 text-white">
          <Plane className="w-8 h-8 mb-2 opacity-80" />
          <h2 className="text-2xl font-bold">
            {user ? `Hey, ${(user.display_name || user.full_name || user.email || "").split(" ")[0]}!` : "Welcome!"}
          </h2>
          <p className="text-white/80 text-sm mt-1">
            Track shared expenses, split costs, and keep your trip budget transparent.
          </p>
          <span className="inline-flex items-center gap-1 mt-3 px-2.5 py-1 rounded-full bg-white/15 text-white text-xs font-medium backdrop-blur-sm">
            ✦ Free for core use — no caps, no ads
          </span>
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

        {/* Demo trip section */}
        {demoTrips.length > 0 && (
          <div className="mb-6">
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="w-4 h-4 text-primary" />
              <h3 className="font-bold text-foreground">Demo Trip</h3>
              <span className="text-xs text-muted-foreground">— explore every feature</span>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {demoTrips.map((trip) => (
                <TripCard
                  key={trip.id}
                  trip={trip}
                  memberCount={getMemberCount(trip.id)}
                  expenseTotal={getExpenseTotal(trip.id)}
                  membership={memberships.find((m) => m.trip_id === trip.id)}
                  onEdit={handleEditTrip}
                  onDelete={handleDeleteTrip}
                  onLeave={handleLeaveTrip}
                />
              ))}
            </div>
          </div>
        )}

        {/* Your trips */}
        <h3 className="font-bold text-foreground mb-3">Your Trips</h3>
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-8 h-8 border-4 border-secondary border-t-primary rounded-full animate-spin" />
          </div>
        ) : realTrips.length === 0 ? (
          <div className="text-center py-12 rounded-2xl border-2 border-dashed border-border">
            <Compass className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-muted-foreground font-medium">No trips yet</p>
            <p className="text-sm text-muted-foreground mt-1">
              Create a trip or join one with an invite code.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {realTrips.map((trip) => (
              <TripCard
                key={trip.id}
                trip={trip}
                memberCount={getMemberCount(trip.id)}
                expenseTotal={getExpenseTotal(trip.id)}
                membership={memberships.find((m) => m.trip_id === trip.id)}
                onEdit={handleEditTrip}
                onDelete={handleDeleteTrip}
                onLeave={handleLeaveTrip}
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

      <EditTripDialog
        open={!!editingTrip}
        onClose={() => setEditingTrip(null)}
        trip={editingTrip}
        onSaved={() => {
          setEditingTrip(null);
          loadData();
        }}
      />

      <LineArtFooter />
    </div>
  );
}