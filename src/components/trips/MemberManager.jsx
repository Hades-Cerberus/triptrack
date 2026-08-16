import React, { useState, useEffect } from "react";
import {
  Crown,
  Shield,
  UserPlus,
  Trash2,
  Check,
  X,
  Loader2,
  Mail,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import MemberList from "@/components/trips/MemberList";
import MemberMenu from "@/components/trips/MemberMenu";
import MemberAvatar from "@/components/trips/MemberAvatar";

export default function MemberManager({ tripId, members, currentMember, onChanged, onOptimisticMembers }) {
  const [joinRequests, setJoinRequests] = useState([]);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const { toast } = useToast();

  const role = currentMember?.role;
  const canManage = role === "admin" || role === "co_admin";
  const canPromote = role === "admin";

  const loadRequests = async () => {
    try {
      const reqs = await base44.entities.JoinRequest.filter({ trip_id: tripId });
      setJoinRequests(reqs);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (canManage) loadRequests();
  }, [tripId, canManage, members.length]);

  const handleAdd = async () => {
    if (!newName.trim()) return;
    const tempMember = {
      id: `temp_${Date.now()}`,
      trip_id: tripId,
      user_name: newName.trim(),
      user_email: newEmail.trim() || undefined,
      role: "member",
      status: "pending",
    };
    onOptimisticMembers?.((prev) => [...prev, tempMember]);
    setNewName("");
    setNewEmail("");
    setAdding(true);
    try {
      await base44.entities.TripMember.create({
        trip_id: tripId,
        user_name: tempMember.user_name,
        user_email: tempMember.user_email || undefined,
        role: "member",
        status: "pending",
      });
      onChanged();
    } catch (e) {
      console.error(e);
      onOptimisticMembers?.((prev) => prev.filter((m) => m.id !== tempMember.id));
      toast({
        title: "Could not add member",
        description: "Please try again.",
        variant: "destructive",
      });
    }
    setAdding(false);
  };

  const handleRemove = async (m) => {
    const prevMembers = members;
    onOptimisticMembers?.((prev) => prev.filter((x) => x.id !== m.id));
    setBusyId(m.id);
    try {
      await base44.entities.TripMember.delete(m.id);
      onChanged();
    } catch (e) {
      console.error(e);
      onOptimisticMembers?.(() => prevMembers);
      toast({
        title: "Could not remove member",
        description: "Please try again.",
        variant: "destructive",
      });
    }
    setBusyId(null);
  };

  const handleApprove = async (req) => {
    const prevRequests = joinRequests;
    const tempMember = {
      id: `temp_${Date.now()}`,
      trip_id: tripId,
      user_name: req.name,
      user_email: req.email || undefined,
      role: "member",
      status: "invited",
    };
    setJoinRequests((prev) => prev.filter((r) => r.id !== req.id));
    onOptimisticMembers?.((prev) => [...prev, tempMember]);
    setBusyId(req.id);
    try {
      await base44.entities.TripMember.create({
        trip_id: tripId,
        user_name: req.name,
        user_email: req.email || undefined,
        role: "member",
        status: "invited",
      });
      await base44.entities.JoinRequest.update(req.id, { status: "approved" });
      loadRequests();
      onChanged();
    } catch (e) {
      console.error(e);
      setJoinRequests(prevRequests);
      onOptimisticMembers?.((prev) => prev.filter((x) => x.id !== tempMember.id));
      toast({
        title: "Could not approve request",
        description: "Please try again.",
        variant: "destructive",
      });
    }
    setBusyId(null);
  };

  const handleReject = async (req) => {
    const prevRequests = joinRequests;
    setJoinRequests((prev) => prev.filter((r) => r.id !== req.id));
    setBusyId(req.id);
    try {
      await base44.entities.JoinRequest.update(req.id, { status: "rejected" });
      loadRequests();
    } catch (e) {
      console.error(e);
      setJoinRequests(prevRequests);
      toast({
        title: "Could not reject request",
        description: "Please try again.",
        variant: "destructive",
      });
    }
    setBusyId(null);
  };

  if (!canManage) {
    return <MemberList members={members} />;
  }

  const pending = members.filter((m) => m.status === "pending" || m.status === "invited");
  const claimed = members.filter((m) => !m.status || m.status === "claimed");
  const openRequests = joinRequests.filter((r) => r.status === "requested");

  return (
    <div className="space-y-5">
      {/* Pre-add form */}
      <div className="p-4 rounded-xl bg-card border border-border space-y-3">
        <div className="flex items-center gap-2 text-sm font-medium text-foreground">
          <UserPlus className="w-4 h-4 text-primary" />
          Pre-add a member
        </div>
        <p className="text-xs text-muted-foreground">
          Add people before they register. They'll claim their spot when they
          join with the trip code.
        </p>
        <div className="flex flex-col sm:flex-row gap-2">
          <Input
            placeholder="Name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="flex-1"
            onKeyDown={(e) => e.key === "Enter" && handleAdd()}
          />
          <Input
            placeholder="Email (optional)"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            className="flex-1"
            onKeyDown={(e) => e.key === "Enter" && handleAdd()}
          />
          <Button onClick={handleAdd} disabled={adding || !newName.trim()} size="sm" className="h-9">
            {adding ? <Loader2 className="w-4 h-4 animate-spin" /> : "Add"}
          </Button>
        </div>
      </div>

      {/* Join requests */}
      {openRequests.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-medium text-foreground flex items-center gap-2">
            <Mail className="w-4 h-4 text-primary" />
            Join requests ({openRequests.length})
          </p>
          {openRequests.map((r) => (
            <div
              key={r.id}
              className="flex items-center gap-3 p-3 rounded-xl bg-accent/5 border border-accent/20"
            >
              <div className="w-9 h-9 rounded-full bg-accent/20 flex items-center justify-center text-accent font-bold text-sm">
                {(r.name || "?").charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-foreground text-sm">{r.name}</p>
                {r.email && (
                  <p className="text-xs text-muted-foreground truncate">{r.email}</p>
                )}
              </div>
              <button
                onClick={() => handleApprove(r)}
                disabled={busyId === r.id}
                aria-label="Approve join request"
                className="min-w-[44px] min-h-[44px] p-2 rounded-lg bg-green-100 text-green-700 hover:bg-green-200 disabled:opacity-50 flex items-center justify-center"
              >
                {busyId === r.id ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
              </button>
              <button
                onClick={() => handleReject(r)}
                disabled={busyId === r.id}
                aria-label="Reject join request"
                className="min-w-[44px] min-h-[44px] p-2 rounded-lg bg-red-100 text-red-700 hover:bg-red-200 disabled:opacity-50 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Pending / unclaimed */}
      {pending.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-medium text-muted-foreground">Waiting to claim</p>
          {pending.map((m) => (
            <div
              key={m.id}
              className="flex items-center gap-3 p-3 rounded-xl bg-secondary/40 border border-dashed border-border"
            >
              <div className="w-9 h-9 rounded-full border-2 border-dashed border-muted-foreground/40 flex items-center justify-center text-muted-foreground">
                <UserPlus className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-muted-foreground text-sm">{m.user_name}</p>
                {m.user_email && (
                  <p className="text-xs text-muted-foreground/70 truncate">{m.user_email}</p>
                )}
              </div>
              {m.status === "invited" && (
                <span className="text-xs text-accent bg-accent/10 px-2 py-0.5 rounded-full">
                  Approved
                </span>
              )}
              <button
                onClick={() => handleRemove(m)}
                disabled={busyId === m.id}
                aria-label="Remove member"
                className="min-w-[44px] min-h-[44px] p-2 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-50 flex items-center justify-center"
              >
                {busyId === m.id ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Claimed members */}
      <div className="space-y-2">
        <p className="text-sm font-medium text-muted-foreground">
          Members ({claimed.length})
        </p>
        {claimed.map((m) => (
          <div
            key={m.id}
            className="flex items-center gap-3 p-3 rounded-xl bg-card border border-border"
          >
            <MemberAvatar name={m.user_name} avatarUrl={m.avatar_url} className="w-9 h-9" textClassName="text-sm" />
            <div className="flex-1 min-w-0">
              <p className="font-medium text-foreground text-sm">{m.user_name}</p>
              {m.user_email && (
                <p className="text-xs text-muted-foreground truncate">{m.user_email}</p>
              )}
            </div>
            {m.role === "admin" && (
              <span className="flex items-center gap-1 text-xs font-medium text-primary bg-primary/10 px-2 py-1 rounded-full">
                <Crown className="w-3 h-3" /> Admin
              </span>
            )}
            {m.role === "co_admin" && (
              <span className="flex items-center gap-1 text-xs font-medium text-accent bg-accent/10 px-2 py-1 rounded-full">
                <Shield className="w-3 h-3" /> Co-admin
              </span>
            )}
            <MemberMenu
              member={m}
              currentMember={currentMember}
              members={members}
              tripId={tripId}
              onChanged={onChanged}
            />
          </div>
        ))}
      </div>
    </div>
  );
}