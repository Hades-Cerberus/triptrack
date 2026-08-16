import React from "react";
import { PRESET_LINE_ART } from "@/lib/presetLineArt";

export default function LineArtFooter() {
  const dayOfYear = Math.floor(
    (Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 86400000
  );
  const url = PRESET_LINE_ART[dayOfYear % PRESET_LINE_ART.length];

  return (
    <div
      className="w-full h-[33vh] pointer-events-none select-none overflow-hidden"
      aria-hidden
    >
      <img
        src={url}
        alt=""
        className="w-[110%] h-full object-cover object-bottom -ml-[5%] mix-blend-multiply dark:invert dark:mix-blend-screen"
      />
    </div>
  );
}