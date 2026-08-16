// Per-trip colour palettes. Anyone in the trip can change the trip's theme.
export const THEME_PALETTES = {
  teal: { name: "Teal", from: "#06D6A0", to: "#118AB2", solid: "#06D6A0" },
  ocean: { name: "Ocean", from: "#118AB2", to: "#073B4C", solid: "#118AB2" },
  sunset: { name: "Sunset", from: "#EF476F", to: "#FFD166", solid: "#EF476F" },
  lavender: { name: "Lavender", from: "#8B5CF6", to: "#6D28D9", solid: "#8B5CF6" },
  forest: { name: "Forest", from: "#16A34A", to: "#065F46", solid: "#16A34A" },
  coral: { name: "Coral", from: "#EF476F", to: "#118AB2", solid: "#EF476F" },
  slate: { name: "Slate", from: "#64748B", to: "#1E293B", solid: "#64748B" },
  rose: { name: "Rose", from: "#F43F5E", to: "#BE123C", solid: "#F43F5E" },
};

export const THEME_LIST = Object.entries(THEME_PALETTES).map(([key, v]) => ({
  key,
  ...v,
}));

export function getTripTheme(themeColor) {
  return THEME_PALETTES[themeColor] || THEME_PALETTES.teal;
}