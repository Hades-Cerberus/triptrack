import React from "react";
import { Palette } from "lucide-react";
import { TRIP_PALETTES } from "@/lib/tripPalettes";

export default function PalettePicker({ trip, onChange }) {
  return (
    <div className="p-4 rounded-xl bg-secondary/50 border border-border">
      <div className="flex items-center gap-2 mb-3">
        <Palette className="w-4 h-4 text-primary" />
        <p className="text-sm font-medium text-foreground">Trip Theme</p>
        <span className="text-xs text-muted-foreground ml-auto">Anyone can change</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {Object.entries(TRIP_PALETTES).map(([key, p]) => {
          const active = (trip?.theme_palette || "mint") === key;
          return (
            <button
              key={key}
              onClick={() => onChange(key)}
              aria-label={`Set trip theme to ${p.label}`}
              className={`flex items-center gap-2 px-3 py-2 min-h-[44px] rounded-lg border transition ${
                active
                  ? "border-primary ring-1 ring-primary bg-card"
                  : "border-border bg-card hover:bg-secondary"
              }`}
            >
              <span
                className="w-4 h-4 rounded-full"
                style={{
                  background: `linear-gradient(135deg, hsl(${p.primary}), hsl(${p.accent}))`,
                }}
              />
              <span className="text-sm font-medium text-foreground">{p.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}