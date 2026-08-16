import React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Check } from "lucide-react";
import { Image } from "@/components/ui/image";
import { PRESET_AVATARS } from "@/lib/presetAvatars";

export default function AvatarPicker({
  open,
  onClose,
  currentAvatarUrl,
  onSelect,
}) {
  const handlePreset = (url) => {
    onSelect(url);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Choose an avatar</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-5 gap-3">
          {PRESET_AVATARS.map((url) => {
            const selected = url === currentAvatarUrl;
            return (
              <button
                key={url}
                onClick={() => handlePreset(url)}
                className={`relative rounded-full overflow-hidden aspect-square ring-2 bg-white transition-all ${
                  selected
                    ? "ring-primary"
                    : "ring-transparent hover:ring-primary/40"
                }`}
              >
                <Image
                  src={url}
                  alt="Preset avatar"
                  className="w-full h-full object-cover"
                  fittingType="fill"
                />
                {selected && (
                  <span className="absolute bottom-0 right-0 w-5 h-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
                    <Check className="w-3 h-3" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}