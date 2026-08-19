// Palette-derived subgroup/category colors. Each key maps to Tailwind token
// classes (no hardcoded hex) so category chips, cards, and pickers stay on-brand
// with the Medium Purple / Crimson / Midnight Blue / Gainsboro identity.
export const SUBGROUP_COLORS = [
  "purple",
  "crimson",
  "midnight",
  "gainsboro",
  "lavender",
  "rose",
];

export const SUBGROUP_COLOR_MAP = {
  purple: "bg-primary/15 text-primary border-primary/30",
  crimson: "bg-accent/15 text-accent border-accent/30",
  midnight: "bg-foreground/10 text-foreground border-foreground/20",
  gainsboro: "bg-secondary text-foreground border-border",
  lavender: "bg-primary/5 text-primary/80 border-primary/15",
  rose: "bg-accent/5 text-accent/80 border-accent/15",
};

export const DEFAULT_SUBGROUP_COLOR = "purple";

// Resolve a stored color key to classes, falling back to the default for any
// legacy key (e.g. "orange") from before the palette migration.
export function subgroupColorClasses(color) {
  return SUBGROUP_COLOR_MAP[color] || SUBGROUP_COLOR_MAP[DEFAULT_SUBGROUP_COLOR];
}