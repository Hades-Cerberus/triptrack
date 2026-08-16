import React from "react";
import { PRESET_LINE_ART } from "@/lib/presetLineArt";

export default function LineArtFooter() {
  const dayOfYear = Math.floor(
    (Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 86400000
  );
  const url = PRESET_LINE_ART[dayOfYear % PRESET_LINE_ART.length];

  return (
    <div className="w-full py-4 pointer-events-none select-none" aria-hidden>
      <div
        className="max-w-sm mx-auto h-24"
        style={{
          backgroundColor: "hsl(var(--primary))",
          backgroundImage:
            "linear-gradient(90deg, hsl(var(--primary)), hsl(var(--accent)))",
          WebkitMaskImage: `url(${url})`,
          WebkitMaskSize: "contain",
          WebkitMaskRepeat: "no-repeat",
          WebkitMaskPosition: "center",
          maskImage: `url(${url})`,
          maskSize: "contain",
          maskRepeat: "no-repeat",
          maskPosition: "center",
          maskMode: "luminance",
        }}
      />
    </div>
  );
}