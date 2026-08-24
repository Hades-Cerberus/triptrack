import React, { useState, useMemo } from "react";
import { motion } from "framer-motion";

// Reusable swipe-left reveal wrapper with a pointer-hover fallback.
// Touch devices: drag the content left to reveal the action buttons.
// Pointer devices: hovering the row slides the content left to reveal them.
const ACTION_WIDTH = 116; // two ~56px action buttons + padding

export default function SwipeableRow({ actions, children, className }) {
  const [open, setOpen] = useState(false);
  const hasHover = useMemo(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(hover: hover)").matches,
    []
  );

  return (
    <div className={`relative overflow-hidden rounded-xl ${className || ""}`}>
      {/* Action buttons revealed behind content on swipe-left / hover */}
      <div
        className={`absolute inset-y-0 right-0 z-20 flex items-stretch gap-1 py-1.5 pr-1.5 bg-secondary/40 transition-opacity duration-150 ${
          open ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        {actions.map((a, i) => (
          <button
            key={i}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              a.onClick();
              setOpen(false);
            }}
            aria-label={a.label}
            className={`w-12 flex items-center justify-center rounded-lg ${a.className || "bg-card text-muted-foreground hover:bg-secondary"}`}
          >
            {a.icon}
          </button>
        ))}
      </div>
      <motion.div
        drag="x"
        dragConstraints={{ left: -ACTION_WIDTH, right: 0 }}
        dragElastic={0.12}
        onDragEnd={(_, info) => setOpen(info.offset.x < -ACTION_WIDTH / 2)}
        onHoverStart={() => hasHover && setOpen(true)}
        onHoverEnd={() => hasHover && setOpen(false)}
        animate={{ x: open ? -ACTION_WIDTH : 0 }}
        transition={{ type: "spring", stiffness: 420, damping: 42 }}
        className="relative will-change-transform"
      >
        {children}
      </motion.div>
    </div>
  );
}