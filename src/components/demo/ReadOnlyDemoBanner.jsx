import { Lock } from "lucide-react";

export default function ReadOnlyDemoBanner({ visible }) {
  if (!visible) return null;
  return (
    <div className="flex items-center justify-center gap-2 py-2 px-4 bg-primary/10 text-primary text-xs font-medium text-center border-b border-primary/20">
      <Lock className="w-3.5 h-3.5 shrink-0" />
      <span>Read-only demo — explore every feature, no changes saved</span>
    </div>
  );
}