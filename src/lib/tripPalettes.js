// Preset per-trip colour palettes. Each value is an HSL channel string
// (e.g. "164 95% 43%") consumed by Tailwind tokens like hsl(var(--primary)).
export const TRIP_PALETTES = {
  mint: { label: "Mint", primary: "164 95% 43%", accent: "195 83% 38%", ring: "164 95% 43%" },
  sunset: { label: "Sunset", primary: "25 95% 55%", accent: "346 84% 61%", ring: "25 95% 55%" },
  ocean: { label: "Ocean", primary: "200 90% 45%", accent: "220 80% 55%", ring: "200 90% 45%" },
  coral: { label: "Coral", primary: "346 84% 61%", accent: "25 95% 55%", ring: "346 84% 61%" },
  lavender: { label: "Lavender", primary: "265 80% 65%", accent: "320 70% 60%", ring: "265 80% 65%" },
};

export function getPaletteStyle(name) {
  const p = TRIP_PALETTES[name] || TRIP_PALETTES.mint;
  return {
    "--primary": p.primary,
    "--accent": p.accent,
    "--ring": p.ring,
  };
}