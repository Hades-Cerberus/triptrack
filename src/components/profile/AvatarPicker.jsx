import React, { useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Upload, Loader2, Check } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Image } from "@/components/ui/image";
import { PRESET_AVATARS } from "@/lib/presetAvatars";

export default function AvatarPicker({
  open,
  onClose,
  currentAvatarUrl,
  onSelect,
}) {
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      onSelect(file_url);
      onClose();
    } catch (err) {
      console.error(err);
    }
    setUploading(false);
  };

  const handlePreset = (url) => {
    onSelect(url);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Choose your avatar</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-5 gap-3">
          {PRESET_AVATARS.map((url) => {
            const selected = url === currentAvatarUrl;
            return (
              <button
                key={url}
                onClick={() => handlePreset(url)}
                className={`relative rounded-full overflow-hidden aspect-square ring-2 transition-all ${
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
        <button
          onClick={() => fileRef.current?.click()}
          className="mt-4 w-full flex items-center justify-center gap-2 p-3 rounded-xl border border-dashed border-border text-sm text-muted-foreground hover:bg-secondary"
        >
          {uploading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Upload className="w-4 h-4" />
          )}
          {uploading ? "Uploading..." : "Upload your own photo"}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFile}
        />
      </DialogContent>
    </Dialog>
  );
}