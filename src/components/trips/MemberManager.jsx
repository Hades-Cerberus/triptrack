import React, { useState, useEffect } from "react";
import {
  Crown,
  Shield,
  UserPlus,
  User,
  Trash2,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import {
  isParticipantMember,
  generateGuestUserId,
} from "@/lib/splitCalculator";
import MemberList from "@/components/trips/MemberList";
import MemberMenu from "@/components/trips/MemberMenu";
import MemberAvatar from "@/components/trips/MemberAvatar";

export default function MemberManager({ tripId, members, currentMember, onChanged, onOptimisticMembers }) {
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [adding, setAdding] = useState(false);
  const [guestName, setGuestName] = useState("");
  const [addingGuest, setAddingGuest] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const { toast } = useToast();

  const role = currentMember?.role;
  const canManage = role === "admin" || role === "co_admin";
  const canPromote = role === "admin";

  const handleAdd = async () => {
    if (!newName.trim()) return;
    const tempMember = {
      id: `temp_${Date.now()}`,
      trip_id: tripId,
      user_name: newName.trim(),
      user_email: newEmail.trim() || undefined,
      role: "member",
      status: "invited",
    };
    onOptimisticMembers?.((prev) => [...prev, tempMember]);
    setNewName("");
    setNewEmail("");
    setAdding(true);
    try {
      const res = await base44.functions.invoke("manageTripMember", {
        action: "add_invited",
        trip_id: tripId,
        name: tempMember.user_name,
        email: tempMember.user_email || null,
      });
      if (res.status >= 400) throw new Error(res.data?.error || "Failed");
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

  const handleAddGuest = async () => {
    const name = guestName.trim();
    if (!name) return;
    const uid = generateGuestUserId();
    const tempMember = {
      id: `temp_${Date.now()}`,
      trip_id: tripId,
      user_id: uid,
      user_name: name,
      role: "member",
      status: "guest",
    };
    onOptimisticMembers?.((prev) => [...prev, tempMember]);
    setGuestName("");
    setAddingGuest(true);
    try {
      const res = await base44.functions.invoke("manageTripMember", {
        action: "add_guest",
        trip_id: tripId,
        name,
        user_id: uid,
      });
      if (res.status >= 400) throw new Error(res.data?.error || "Failed");
      onChanged();
    } catch (e) {
      console.error(e);
      onOptimisticMembers?.((prev) =>
        prev.filter((m) => m.id !== tempMember.id)
      );
      toast({
        title: "Could not add friend",
        description: "Please try again.",
        variant: "destructive",
      });
    }
    setAddingGuest(false);
  };

  const handleRemove = async (m) => {
    const prevMembers = members;
    const willGhost = !m.status || m.status === "claimed" || m.status === "guest";
    onOptimisticMembers?.((prev) =>
      willGhost
        ? prev.map((x) => (x.id === m.id ? { ...x, status: "ghost", role: "member" } : x))
        : prev.filter((x) => x.id !== m.id)
    );
    setBusyId(m.id);
    try {
      const res = await base44.functions.invoke("manageTripMember", {
        action: "remove",
        trip_id: tripId,
        member_id: m.id,
      });
      if (res.status >= 400) throw new Error(res.data?.error || "Failed");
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

  if (!canManage) {
    return <MemberList members={members} />;
  }

  const pending = members.filter((m) => m.status === "pending" || m.status === "invited");
  const claimed = members.filter(isParticipantMember);

  return (
    <div className="space-y-5">
      {/* Pre-add form */}
      <div className="p-4 rounded-xl bg-card border border-border space-y-3">
        <div className="flex items-center gap-2 text-sm font-medium text-foreground">
          <UserPlus className="w-4 h-4 text-primary" />
          Pre-add a member
        </div>
        <p className="text-xs text-muted-foreground">
          Add people to the trip. They'll appear as invited until they join
          with the trip code.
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

      {/* Add a friend without sign-up */}
      <div className="p-4 rounded-xl bg-card border border-border space-y-3">
        <div className="flex items-center gap-2 text-sm font-medium text-foreground">
          <User className="w-4 h-4 text-primary" />
          Add a friend (no sign-up)
        </div>
        <p className="text-xs text-muted-foreground">
          Add someone by name only. They can pay and share costs as a guest —
          no account needed.
        </p>
        <div className="flex gap-2">
          <Input
            placeholder="Friend's name"
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
            className="flex-1"
            onKeyDown={(e) => e.key === "Enter" && handleAddGuest()}
          />
          <Button
            onClick={handleAddGuest}
            disabled={addingGuest || !guestName.trim()}
            size="sm"
            className="h-9"
          >
            {addingGuest ? <Loader2 className="w-4 h-4 animate-spin" /> : "Add"}
          </Button>
        </div>
      </div>

      {/* Invited */}
      {pending.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-medium text-muted-foreground">Invited</p>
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
            <MemberAvatar name={m.user_name} avatarUrl={m.avatar_url} className={`w-9 h-9 ${m.status === "ghost" ? "grayscale opacity-60" : ""}`} textClassName="text-sm" />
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
            {m.status === "guest" && (
              <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground bg-muted px-2 py-1 rounded-full">
                <User className="w-3 h-3" /> Guest
              </span>
            )}
            {m.status === "ghost" && (
              <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground bg-muted px-2 py-1 rounded-full">
                <User className="w-3 h-3" /> Removed
              </span>
            )}
            {m.status !== "ghost" && (
              <MemberMenu
                member={m}
                currentMember={currentMember}
                members={members}
                tripId={tripId}
                onChanged={onChanged}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}