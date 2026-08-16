import React from "react";

// One landscape silhouette per day of the week (0 = Sunday ... 6 = Saturday).
const LANDSCAPES = [
  // Sunday — Mountains
  "M0,200 L0,120 L180,40 L320,110 L480,30 L640,100 L820,50 L1000,120 L1180,60 L1340,110 L1440,70 L1440,200 Z",
  // Monday — Rolling hills
  "M0,200 L0,150 Q200,100 400,140 T800,130 T1200,150 T1440,120 L1440,200 Z",
  // Tuesday — City skyline
  "M0,200 L0,140 L60,140 L60,80 L100,80 L100,140 L160,140 L160,100 L200,100 L200,60 L240,60 L240,120 L300,120 L300,90 L360,90 L360,140 L440,140 L440,70 L480,70 L480,130 L560,130 L560,100 L620,100 L620,150 L720,150 L720,80 L780,80 L780,140 L860,140 L860,110 L920,110 L920,150 L1000,150 L1000,90 L1060,90 L1060,140 L1160,140 L1160,100 L1220,100 L1220,60 L1260,60 L1260,130 L1340,130 L1340,110 L1440,110 L1440,200 Z",
  // Wednesday — Desert dunes
  "M0,200 L0,160 Q200,110 400,150 Q600,190 800,140 Q1000,90 1200,150 Q1320,180 1440,140 L1440,200 Z",
  // Thursday — Forest trees
  "M0,200 L0,170 L40,90 L80,170 L120,100 L160,170 L220,80 L280,170 L340,95 L400,170 L460,85 L520,170 L580,100 L640,170 L700,90 L760,170 L820,105 L880,170 L940,85 L1000,170 L1060,95 L1120,170 L1180,90 L1240,170 L1300,100 L1360,170 L1420,95 L1440,170 L1440,200 Z",
  // Friday — Islands
  "M0,200 L0,180 Q120,160 240,180 Q360,200 480,175 Q600,150 720,180 Q840,200 960,170 Q1080,145 1200,180 Q1320,200 1440,175 L1440,200 Z",
  // Saturday — Cliffs
  "M0,200 L0,150 L120,150 L120,90 L260,90 L260,150 L420,150 L420,110 L560,110 L560,160 L700,160 L700,100 L840,100 L840,150 L980,150 L980,120 L1120,120 L1120,160 L1260,160 L1260,90 L1380,90 L1380,150 L1440,150 L1440,200 Z",
];

export default function LandscapeSilhouette({ className = "" }) {
  const day = new Date().getDay();
  const d = LANDSCAPES[day % LANDSCAPES.length];
  return (
    <div
      className={`pointer-events-none w-full overflow-hidden ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 1440 200"
        preserveAspectRatio="none"
        className="w-full h-28 sm:h-36"
      >
        <defs>
          <linearGradient id="ls-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#a78bfa" />
            <stop offset="100%" stopColor="#7c3aed" />
          </linearGradient>
        </defs>
        <path
          d={d}
          fill="url(#ls-grad)"
          stroke="#c4b5fd"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}