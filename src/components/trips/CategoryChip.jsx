import React from "react";
import { subgroupSolidClasses } from "@/lib/subgroupColors";

// Unified category chip — consistent height (h-8), radius (rounded-full), and
// styling across existing categories, suggested defaults, and the "add new" chip.
// Selected = solid fill + colored ring; unselected = outline only.
export default function CategoryChip({
  label,
  selected,
  onClick,
  disabled,
  color,
  variant = "default",
  icon,
}) {
  const base =
    "inline-flex items-center gap-1 h-8 px-3 rounded-full text-sm font-medium border transition-colors disabled:opacity-50 disabled:pointer-events-none";

  if (variant === "suggested") {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className={`${base} border-dashed border-muted-foreground/40 text-muted-foreground hover:bg-secondary/60`}
      >
        {icon}
        {label}
      </button>
    );
  }
  if (variant === "add") {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className={`${base} border-2 border-dashed border-primary/50 text-primary hover:bg-primary/5`}
      >
        {icon}
        {label}
      </button>
    );
  }

  const classes = selected
    ? subgroupSolidClasses(color)
    : "border-border text-foreground bg-transparent hover:bg-secondary/60";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`${base} ${classes}`}
    >
      {label}
    </button>
  );
}