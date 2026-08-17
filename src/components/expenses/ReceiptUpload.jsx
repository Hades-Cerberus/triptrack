import React, { useRef, useState } from "react";
import { Camera, X, Loader2, Sparkles } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Image } from "@/components/ui/image";

export default function ReceiptUpload({ receiptUrl, onUpload, onExtracted }) {
  const fileRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);

  const analyzeReceipt = async (url) => {
    if (!onExtracted) return;
    setAnalyzing(true);
    try {
      const res = await base44.integrations.Core.InvokeLLM({
        prompt:
          "Extract data from this receipt image. Return the grand total amount, the tax amount, a short description/merchant name, the date, the currency code, and an itemized list of line items. Each line item has a description and an amount (number). Return amounts as numbers, date as YYYY-MM-DD, currency as a 3-letter ISO code (e.g. USD, EUR). If a field cannot be determined, return null for it; if line items can't be read, return an empty array.",
        file_urls: [url],
        response_json_schema: {
          type: "object",
          properties: {
            amount: { type: "number" },
            tax: { type: "number" },
            description: { type: "string" },
            date: { type: "string" },
            currency: { type: "string" },
            line_items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  description: { type: "string" },
                  amount: { type: "number" },
                },
              },
            },
          },
        },
      });
      onExtracted({
        amount: res?.amount ?? null,
        tax: res?.tax ?? null,
        description: res?.description || "",
        date: res?.date || "",
        currency: res?.currency || "",
        line_items: Array.isArray(res?.line_items) ? res.line_items : [],
      });
    } catch (err) {
      console.error(err);
    }
    setAnalyzing(false);
  };

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      onUpload(file_url);
      setUploading(false);
      await analyzeReceipt(file_url);
    } catch (err) {
      console.error(err);
      setUploading(false);
    }
  };

  const busy = uploading || analyzing;

  return (
    <div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFile}
      />
      {receiptUrl ? (
        <div className="relative rounded-xl overflow-hidden border border-border">
          <Image src={receiptUrl} alt="Receipt" className="w-full h-48 object-cover" fittingType="fill" />
          {analyzing && (
            <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center gap-2 text-white">
              <Loader2 className="w-6 h-6 animate-spin" />
              <span className="text-sm font-medium">Analyzing receipt…</span>
            </div>
          )}
          <button
            type="button"
            onClick={() => onUpload("")}
            className="absolute top-2 right-2 bg-black/60 text-white rounded-full p-1.5 hover:bg-black/80"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          className="w-full h-32 rounded-xl border-2 border-dashed border-border flex flex-col items-center justify-center gap-2 text-muted-foreground hover:border-primary hover:text-primary transition-colors disabled:opacity-60"
        >
          {busy ? (
            <>
              <Loader2 className="w-6 h-6 animate-spin" />
              <span className="text-sm font-medium">
                {uploading ? "Uploading..." : "Analyzing receipt…"}
              </span>
            </>
          ) : (
            <>
              <Camera className="w-6 h-6" />
              <span className="text-sm font-medium">Add receipt photo</span>
              {onExtracted && (
                <span className="text-xs text-primary/70 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> Auto-fills the details
                </span>
              )}
            </>
          )}
        </button>
      )}
    </div>
  );
}