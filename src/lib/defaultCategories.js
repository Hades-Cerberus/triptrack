// Canonical default expense categories seeded into every new trip and offered
// as one-tap quick-pick suggestions on the Add Expense screen.
// `icon` is a lucide-react icon name (stored as metadata on the Subgroup);
// `color` matches the palette used by SubgroupManager.
export const DEFAULT_CATEGORIES = [
  { name: "Food", icon: "UtensilsCrossed", color: "crimson" },
  { name: "Transport", icon: "Car", color: "midnight" },
  { name: "Lodging", icon: "BedDouble", color: "purple" },
  { name: "Activities", icon: "Mountain", color: "rose" },
  { name: "Shopping", icon: "ShoppingBag", color: "lavender" },
  { name: "Misc", icon: "Tag", color: "gainsboro" },
];