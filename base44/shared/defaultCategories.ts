// Canonical default expense categories seeded into every new trip. Mirrors
// src/lib/defaultCategories.js (backend functions can't import from src/).
export const DEFAULT_CATEGORIES = [
  { name: "Food", icon: "UtensilsCrossed", color: "orange" },
  { name: "Transport", icon: "Car", color: "blue" },
  { name: "Lodging", icon: "BedDouble", color: "purple" },
  { name: "Activities", icon: "Mountain", color: "green" },
  { name: "Shopping", icon: "ShoppingBag", color: "pink" },
  { name: "Misc", icon: "Tag", color: "teal" },
];