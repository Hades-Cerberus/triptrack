import React, { useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Upload, Image as ImageIcon, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";

export default function AvatarChoice({
  open,
  onClose,
  onUploaded,
  onChoosePreset,
}) {
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      onUploaded(file_url);
      onClose();
    } catch (err) {
      console.error(err);
    }
    setUploading(false);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Change avatar</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="flex flex-col items-center gap-2 p-4 rounded-xl border border-border hover:bg-secondary"
          >
            {uploading ? (
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            ) : (
              <Upload className="w-6 h-6 text-primary" />
            )}
            <span className="text-sm font-medium">Upload Photo</span>
          </button>
          <button
            onClick={() => {
              onClose();
              onChoosePreset();
            }}
            className="flex flex-col items-center gap-2 p-4 rounded-xl border border-border hover:bg-secondary"
          >
            <ImageIcon className="w-6 h-6 text-primary" />
            <span className="text-sm font-medium">Choose Avatar</span>
          </button>
        </div>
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