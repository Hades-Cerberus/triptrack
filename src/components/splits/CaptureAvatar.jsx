import React from "react";

// html2canvas-friendly avatar: explicit pixel dimensions, inline flex
// centering, and leading-none (lineHeight: 1) on the initial so the letter
// renders perfectly centered in the circle. html2canvas mis-measures flex
// baseline centering and Tailwind line-heights, so we inline the critical
// layout values. The gradient background is kept as Tailwind classes so it
// respects the trip's theme palette (resolved by the browser before capture).
export default function CaptureAvatar({ name, avatarUrl, size = 36 }) {
  const initial = (name || "?").charAt(0).toUpperCase();
  const fontSize = Math.round(size * 0.42);
  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={name || "Avatar"}
        crossOrigin="anonymous"
        style={{
          width: size,
          height: size,
          borderRadius: "50%",
          objectFit: "cover",
          flexShrink: 0,
          display: "block",
        }}
      />
    );
  }
  return (
    <div
      className="rounded-full bg-gradient-to-br from-primary to-accent text-white font-bold flex items-center justify-center shrink-0"
      style={{ width: size, height: size, fontSize, lineHeight: 1, flexShrink: 0 }}
    >
      {initial}
    </div>
  );
}