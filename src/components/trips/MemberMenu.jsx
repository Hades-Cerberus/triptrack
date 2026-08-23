import React, { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  MoreVertical,
  Pencil,
  Shield,
  Trash2,
  ImagePlus,
  LogOut,
  Crown,
  Check,
  Loader2,
  GitMerge,
} from "lucide-react";
import { base44 } from "@/api/base44Client";
import { normalizeName } from "@/lib/splitCalculator";

const ROLES = [
  { value: "admin", label: "Admin", icon: Crown },
  { value: "co_admin", label: "Co-admin", icon: Shield },
  { value: "member", label: "Member", icon: null },
];

export default function MemberMenu({ member, currentMember, members, tripId, onChanged }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [name, setName] = useState(member.user_name);
  const [busy, setBusy] = useState(false);
  const [mergeOpen, setMergeOpen] = useState(false);
  const [mergeTargetId, setMergeTargetId] = useState(null);
  const [mergeBusy, setMergeBusy] = useState(false);
  const fileRef = useRef(null);

  const role = currentMember?.role;
  const canManage = role === "admin" || role === "co_admin";
  const canPromote = role === "admin";
  const isSelf = !!member.user_id && member.user_id === currentMember?.user_id;
  const isClaimed =
    !member.status || member.status === "claimed" || member.status === "guest";

  const claimedAdmins = members.filter(
    (m) => m.role === "admin" && (!m.status || m.status === "claimed")
  );
  const isLastAdmin = member.role === "admin" && claimedAdmins.length <= 1;

  let roleOptions = [];
  if (canManage) {
    roleOptions = canPromote ? ROLES : ROLES.filter((r) => r.value !== "admin");
  }
  const canChangeRole =
    canManage &&
    !isSelf &&
    !isLastAdmin &&
    (member.role !== "admin" || canPromote) &&
    isClaimed;
  const canRemove =
    canManage &&
    !isSelf &&
    member.role !== "admin" &&
    isClaimed &&
    (canPromote || member.role === "member");
  const canLeave = isSelf && isClaimed && !isLastAdmin;
  const canBackground = canManage && isClaimed;

  const mergeCandidates = (members || []).filter(
    (m) =>
      member.status === "guest" &&
      m.id !== member.id &&
      m.user_id &&
      (!m.status || m.status === "claimed") &&
      normalizeName(m.user_name) === normalizeName(member.user_name)
  );
  const canMergeDuplicate =
    canManage && member.status === "guest" && mergeCandidates.length > 0;

  const handleMergeDuplicate = async () => {
    if (!mergeTargetId) return;
    setMergeBusy(true);
    try {
      const res = await base44.functions.invoke("manageTripMember", {
        action: "merge_duplicate",
        trip_id: tripId,
        guest_member_id: member.id,
        target_member_id: mergeTargetId,
      });
      if (res.status >= 400) throw new Error(res.data?.error || "Failed");
      setMergeOpen(false);
      onChanged();
    } catch (e) {
      console.error(e);
    }
    setMergeBusy(false);
  };

  const handleRoleChange = async (newRole) => {
    if (newRole === member.role) return;
    setBusy(true);
    try {
      const res = await base44.functions.invoke("manageTripMember", {
        action: "set_role",
        trip_id: tripId,
        member_id: member.id,
        role: newRole,
      });
      if (res.status >= 400) throw new Error(res.data?.error || "Failed");
      onChanged();
    } catch (e) {
      console.error(e);
    }
    setBusy(false);
  };

  const handleRemove = async () => {
    if (!window.confirm(`Remove ${member.user_name} from this trip?`)) return;
    setBusy(true);
    try {
      const res = await base44.functions.invoke("manageTripMember", {
        action: "remove",
        trip_id: tripId,
        member_id: member.id,
      });
      if (res.status >= 400) throw new Error(res.data?.error || "Failed");
      onChanged();
    } catch (e) {
      console.error(e);
    }
    setBusy(false);
  };

  const handleLeave = async () => {
    if (!window.confirm("Leave this trip?")) return;
    setBusy(true);
    try {
      const res = await base44.functions.invoke("manageTripMember", {
        action: "leave",
        trip_id: tripId,
        member_id: member.id,
      });
      if (res.status >= 400) throw new Error(res.data?.error || "Failed");
      navigate("/");
    } catch (e) {
      console.error(e);
    }
    setBusy(false);
  };

  const handleBackground = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      const res = await base44.functions.invoke("updateTrip", {
        trip_id: tripId,
        payload: { background_image_url: file_url },
      });
      if (res.status >= 400) throw new Error(res.data?.error || "Failed");
      onChanged();
    } catch (err) {
      console.error(err);
    }
    setBusy(false);
  };

  const handleSaveName = async () => {
    if (!name.trim()) return;
    setBusy(true);
    try {
      const res = await base44.functions.invoke("manageTripMember", {
        action: "set_name",
        trip_id: tripId,
        member_id: member.id,
        name: name.trim(),
      });
      if (res.status >= 400) throw new Error(res.data?.error || "Failed");
      setEditOpen(false);
      onChanged();
    } catch (e) {
      console.error(e);
    }
    setBusy(false);
  };

  if (!canManage && !isSelf) return null;

  return (
    <>
      <DropdownMenu open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger asChild>
          <button
            onClick={(e) => e.stopPropagation()}
            disabled={busy}
            aria-label="Member options"
            className="min-w-[44px] min-h-[44px] p-1.5 rounded-lg text-muted-foreground hover:bg-secondary disabled:opacity-50 flex items-center justify-center"
          >
            {busy ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <MoreVertical className="w-4 h-4" />
            )}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          onClick={(e) => e.stopPropagation()}
        >
          {canManage && isClaimed && (
            <DropdownMenuItem
              onClick={() => {
                setEditOpen(true);
                setOpen(false);
              }}
            >
              <Pencil className="w-4 h-4" /> Edit name
            </DropdownMenuItem>
          )}
          {canMergeDuplicate && (
            <DropdownMenuItem
              onClick={() => {
                setMergeTargetId(mergeCandidates[0].id);
                setMergeOpen(true);
                setOpen(false);
              }}
            >
              <GitMerge className="w-4 h-4" /> Merge duplicate
            </DropdownMenuItem>
          )}
          {canChangeRole && (
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                <Shield className="w-4 h-4" /> Change role
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                {roleOptions.map((r) => (
                  <DropdownMenuItem
                    key={r.value}
                    onClick={() => handleRoleChange(r.value)}
                    disabled={r.value === member.role}
                  >
                    <span className="flex items-center gap-2">
                      {r.icon && <r.icon className="w-3.5 h-3.5" />}
                      {r.label}
                      {r.value === member.role && (
                        <Check className="w-3 h-3 ml-auto" />
                      )}
                    </span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          )}
          {canBackground && (
            <DropdownMenuItem onClick={() => fileRef.current?.click()}>
              <ImagePlus className="w-4 h-4" /> Add trip background
            </DropdownMenuItem>
          )}
          {canRemove && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={handleRemove}
                className="text-destructive"
              >
                <Trash2 className="w-4 h-4" /> Remove from trip
              </DropdownMenuItem>
            </>
          )}
          {canLeave && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={handleLeave}
                className="text-destructive"
              >
                <LogOut className="w-4 h-4" /> Leave trip
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleBackground}
      />
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Edit name</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor="member-name">Display name</Label>
              <Input
                id="member-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveName} disabled={busy || !name.trim()}>
              {busy ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={mergeOpen} onOpenChange={setMergeOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Merge duplicate</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Merge{" "}
              <span className="font-medium text-foreground">
                {member.user_name}
              </span>{" "}
              (guest) into a claimed member. Their expenses and balances move
              to that member, and the guest entry is removed.
            </p>
            <div>
              <Label htmlFor="merge-target">Merge into</Label>
              <select
                id="merge-target"
                value={mergeTargetId || ""}
                onChange={(e) => setMergeTargetId(e.target.value)}
                className="mt-1 w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm"
              >
                {mergeCandidates.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.user_name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMergeOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleMergeDuplicate}
              disabled={mergeBusy || !mergeTargetId}
            >
              {mergeBusy ? "Merging..." : "Merge"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}