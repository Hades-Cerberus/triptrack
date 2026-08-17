import React, { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  ArrowLeft,
  Pencil,
  Loader2,
  Camera,
  LogOut,
  Check,
  Trash2,
  GraduationCap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import LineArtFooter from "@/components/layout/LineArtFooter";
import { Label } from "@/components/ui/label";
import { base44 } from "@/api/base44Client";
import { Image } from "@/components/ui/image";
import AvatarPicker from "@/components/profile/AvatarPicker";
import AvatarChoice from "@/components/profile/AvatarChoice";
import ThemeToggle from "@/components/profile/ThemeToggle";
import { useToast } from "@/components/ui/use-toast";
import { requestTutorialReplay } from "@/lib/tutorialState";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";

export default function Profile() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [bgUrl, setBgUrl] = useState("");
  const [age, setAge] = useState("");
  const [phone, setPhone] = useState("");
  const [upiVpa, setUpiVpa] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(null);
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [showAvatarChoice, setShowAvatarChoice] = useState(false);
  const { toast } = useToast();
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const load = async () => {
    try {
      const me = await base44.auth.me();
      setUser(me);
      setName(me.display_name || me.full_name || "");
      setAvatarUrl(me.avatar_url || "");
      setBgUrl(me.background_url || "");
      setAge(me.age != null ? String(me.age) : "");
      setPhone(me.phone_number || "");
      setUpiVpa(me.upi_vpa || "");
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleUpload = async (e, kind) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(kind);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      if (kind === "avatar") setAvatarUrl(file_url);
      else setBgUrl(file_url);
    } catch (err) {
      console.error(err);
    }
    setUploading(null);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await base44.auth.updateMe({
        display_name: name.trim() || null,
        avatar_url: avatarUrl || null,
        background_url: bgUrl || null,
        age: age ? Number(age) : null,
        phone_number: phone.trim() || null,
        upi_vpa: upiVpa.trim() || null,
      });
      try {
        await base44.entities.TripMember.updateMany(
          { user_id: user.id },
          { $set: { user_name: name.trim(), avatar_url: avatarUrl || null, upi_vpa: upiVpa.trim() || null } }
        );
      } catch (e) {
        console.error(e);
      }
      try {
        await base44.entities.Expense.updateMany(
          { paid_by: user.id },
          { $set: { paid_by_name: name.trim(), paid_by_avatar_url: avatarUrl || null } }
        );
      } catch (e) {
        console.error(e);
      }
      setEditing(false);
      load();
    } catch (e) {
      console.error(e);
    }
    setSaving(false);
  };

  const handleLogout = async () => {
    await base44.auth.logout();
    window.location.href = "/";
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      await base44.functions.invoke("deleteAccount", {});
      await base44.auth.logout();
      window.location.href = "/login";
    } catch (e) {
      console.error(e);
      toast({
        title: "Could not delete account",
        description: "Please try again or contact support.",
        variant: "destructive",
      });
      setDeleting(false);
      setDeleteOpen(false);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-secondary border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  const displayName = user.display_name || user.full_name || "—";

  return (
    <div className="min-h-screen bg-background pb-20">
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
          <h1 className="font-bold text-lg text-foreground">Profile</h1>
          <div className="ml-auto flex items-center gap-2">
            {editing ? (
              <Button size="sm" onClick={handleSave} disabled={saving}>
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}{" "}
                Save
              </Button>
            ) : (
              <Button
                size="sm"
                variant="outline"
                aria-label="Edit profile"
                onClick={() => setEditing(true)}
              >
                <Pencil className="w-4 h-4" /> Edit
              </Button>
            )}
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

      <main className="max-w-2xl mx-auto px-4 py-6">
        {/* Banner */}
        <div className="relative rounded-2xl overflow-hidden border border-border">
          <div className="aspect-[16/5] bg-gradient-to-br from-primary to-accent">
            {bgUrl && (
              <Image
                src={bgUrl}
                alt="Background"
                className="w-full h-full object-cover"
                fittingType="fill"
              />
            )}
          </div>
          {editing && (
            <label className="absolute bottom-3 right-3 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/60 text-white text-sm cursor-pointer hover:bg-black/70">
              {uploading === "bg" ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Camera className="w-4 h-4" />
              )}
              {uploading === "bg" ? "Uploading..." : "Change cover"}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleUpload(e, "bg")}
              />
            </label>
          )}
          {/* Avatar */}
          <div className="absolute left-4 top-1/2 -translate-y-1/2">
            <button
              onClick={() => setShowAvatarChoice(true)}
              className="relative w-24 h-24 rounded-full border-4 border-background bg-secondary overflow-hidden"
            >
              {avatarUrl ? (
                <Image
                  src={avatarUrl}
                  alt="Avatar"
                  className="w-full h-full object-cover"
                  fittingType="fill"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-3xl font-bold text-primary">
                  {(user.display_name || user.full_name || user.email || "?")
                    .charAt(0)
                    .toUpperCase()}
                </div>
              )}
              <span className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow">
                <Camera className="w-3.5 h-3.5" />
              </span>
            </button>
          </div>
        </div>

        {/* Info */}
        <div className="mt-6 space-y-4">
          <div>
            <Label>Display Name</Label>
            {editing ? (
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
              />
            ) : (
              <p className="text-xl font-bold text-foreground">{displayName}</p>
            )}
          </div>
          <div>
            <Label>Email</Label>
            <p className="text-muted-foreground">{user.email}</p>
          </div>
          <div>
            <Label>Age</Label>
            {editing ? (
              <Input
                type="number"
                min="0"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="Add your age"
              />
            ) : (
              <p className="text-muted-foreground">
                {user.age != null ? user.age : "—"}
              </p>
            )}
          </div>
          <div>
            <Label>Phone Number</Label>
            {editing ? (
              <Input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Add your phone number"
              />
            ) : (
              <p className="text-muted-foreground">
                {user.phone_number || "—"}
              </p>
            )}
          </div>
          <div>
            <Label>UPI ID (for settlements)</Label>
            {editing ? (
              <>
                <Input
                  value={upiVpa}
                  onChange={(e) => setUpiVpa(e.target.value)}
                  placeholder="yourname@bank"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Lets friends pay you via Google Pay / PhonePe when settling up.
                </p>
              </>
            ) : (
              <p className="text-muted-foreground">
                {user.upi_vpa || "—"}
              </p>
            )}
          </div>
        </div>

        {/* Appearance */}
        <div className="mt-6 space-y-2">
          <Label>Appearance</Label>
          <ThemeToggle />
        </div>

        {/* Help */}
        <div className="mt-6 space-y-2">
          <Label>Help</Label>
          <button
            onClick={requestTutorialReplay}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl border border-border bg-card hover:bg-secondary/60 transition-colors text-left"
          >
            <span className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center">
              <GraduationCap className="w-5 h-5" />
            </span>
            <span className="flex-1">
              <span className="block text-sm font-medium text-foreground">
                View tutorial again
              </span>
              <span className="block text-xs text-muted-foreground">
                Replay the quick feature walkthrough
              </span>
            </span>
          </button>
          <Link
            to="/trash"
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl border border-border bg-card hover:bg-secondary/60 transition-colors text-left"
          >
            <span className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center">
              <Trash2 className="w-5 h-5" />
            </span>
            <span className="flex-1">
              <span className="block text-sm font-medium text-foreground">
                Recently deleted
              </span>
              <span className="block text-xs text-muted-foreground">
                Restore trips and expenses you've removed
              </span>
            </span>
          </Link>
        </div>

        {/* Danger zone */}
        <div className="mt-8">
          <Button
            variant="destructive"
            onClick={() => setDeleteOpen(true)}
            className="w-full rounded-xl h-12"
          >
            <Trash2 className="w-4 h-4 mr-2" />
            Delete Account
          </Button>
          <p className="text-xs text-muted-foreground text-center mt-2">
            Permanently removes your trips, expenses, and memberships.
          </p>
        </div>
      </main>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete account?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes all of your trips, expenses, subgroups,
              memberships, and join requests. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleDeleteAccount();
              }}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                "Delete everything"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AvatarChoice
        open={showAvatarChoice}
        onClose={() => setShowAvatarChoice(false)}
        onUploaded={(url) => setAvatarUrl(url)}
        onChoosePreset={() => setShowAvatarPicker(true)}
      />
      <AvatarPicker
        open={showAvatarPicker}
        onClose={() => setShowAvatarPicker(false)}
        currentAvatarUrl={avatarUrl}
        onSelect={(url) => setAvatarUrl(url)}
      />
      <LineArtFooter />
    </div>
  );
}