import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Check } from "lucide-react";
import { THEME_LIST } from "@/lib/tripThemes";
import { base44 } from "@/api/base44Client";

export default function TripThemePicker({ open, onClose, trip, onSaved }) {
  const [saving, setSaving] = useState(false);
  const current = trip?.theme_color || "teal";

  const handlePick = async (key) => {
    if (key === current) {
      onClose();
      return;
    }
    setSaving(true);
    try {
      await base44.entities.Trip.update(trip.id, { theme_color: key });
      onSaved(key);
    } catch (e) {
      console.error(e);
    }
    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Trip Theme</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground -mt-2">
          Pick a colour palette for this trip. Anyone in the group can change it.
        </p>
        <div className="grid grid-cols-4 gap-3">
          {THEME_LIST.map((t) => {
            const selected = current === t.key;
            return (
              <button
                key={t.key}
                onClick={() => handlePick(t.key)}
                disabled={saving}
                className={`relative h-16 rounded-xl overflow-hidden ring-2 transition-all ${
                  selected
                    ? "ring-primary"
                    : "ring-transparent hover:ring-primary/40"
                }`}
                style={{ background: `linear-gradient(135deg, ${t.from}, ${t.to})` }}
              >
                <span className="absolute bottom-1 left-1.5 text-[10px] font-medium text-white/90 drop-shadow">
                  {t.name}
                </span>
                {selected && (
                  <span className="absolute top-1 right-1 w-5 h-5 rounded-full bg-white/90 flex items-center justify-center">
                    <Check className="w-3 h-3 text-foreground" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}