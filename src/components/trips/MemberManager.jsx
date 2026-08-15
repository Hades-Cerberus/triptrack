import React, { useState, useEffect } from "react";
import {
  Crown,
  Shield,
  UserPlus,
  Trash2,
  Check,
  X,
  Loader2,
  UserCog,
  Mail,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";
import MemberList from "@/components/trips/MemberList";

export default function MemberManager({ tripId, members, currentMember, onChanged }) {
  const [joinRequests, setJoinRequests] = useState([]);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState(null);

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
    setAdding(true);
    try {
      await base44.entities.TripMember.create({
        trip_id: tripId,
        user_name: newName.trim(),
        user_email: newEmail.trim() || undefined,
        role: "member",
        status: "pending",
      });
      setNewName("");
      setNewEmail("");
      onChanged();
    } catch (e) {
      console.error(e);
    }
    setAdding(false);
  };

  const handleRemove = async (m) => {
    setBusyId(m.id);
    try {
      await base44.entities.TripMember.delete(m.id);
      onChanged();
    } catch (e) {
      console.error(e);
    }
    setBusyId(null);
  };

  const handlePromote = async (m) => {
    setBusyId(m.id);
    try {
      const newRole = m.role === "co_admin" ? "member" : "co_admin";
      await base44.entities.TripMember.update(m.id, { role: newRole });
      onChanged();
    } catch (e) {
      console.error(e);
    }
    setBusyId(null);
  };

  const handleApprove = async (req) => {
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
    }
    setBusyId(null);
  };

  const handleReject = async (req) => {
    setBusyId(req.id);
    try {
      await base44.entities.JoinRequest.update(req.id, { status: "rejected" });
      loadRequests();
    } catch (e) {
      console.error(e);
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
                className="p-2 rounded-lg bg-green-100 text-green-700 hover:bg-green-200 disabled:opacity-50"
                title="Approve"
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
                className="p-2 rounded-lg bg-red-100 text-red-700 hover:bg-red-200 disabled:opacity-50"
                title="Reject"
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
                className="p-2 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                title="Remove"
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
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white font-bold text-sm">
              {(m.user_name || "?").charAt(0).toUpperCase()}
            </div>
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
            {canPromote && m.role !== "admin" && m.user_id !== currentMember?.user_id && (
              <button
                onClick={() => handlePromote(m)}
                disabled={busyId === m.id}
                title={m.role === "co_admin" ? "Demote to member" : "Promote to co-admin"}
                className="p-2 rounded-lg text-muted-foreground hover:bg-secondary disabled:opacity-50"
              >
                {busyId === m.id ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <UserCog className="w-4 h-4" />
                )}
              </button>
            )}
            {m.role !== "admin" && m.user_id !== currentMember?.user_id && (
              <button
                onClick={() => handleRemove(m)}
                disabled={busyId === m.id}
                className="p-2 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                title="Remove"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}