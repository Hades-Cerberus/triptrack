import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Upload, Image as ImageIcon } from "lucide-react";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { base44 } from "@/api/base44Client";
import { Image } from "@/components/ui/image";

const CURRENCIES = [
  { code: "USD", symbol: "$" },
  { code: "EUR", symbol: "€" },
  { code: "GBP", symbol: "£" },
  { code: "INR", symbol: "₹" },
  { code: "JPY", symbol: "¥" },
  { code: "AUD", symbol: "A$" },
  { code: "CAD", symbol: "C$" },
  { code: "THB", symbol: "฿" },
  { code: "MXN", symbol: "$" },
  { code: "BRL", symbol: "R$" },
];

export default function EditTripDialog({ open, onClose, trip, onSaved }) {
  const [form, setForm] = useState({
    name: "",
    destination: "",
    description: "",
    start_date: "",
    end_date: "",
    currency: "USD",
    currency_symbol: "$",
    background_image_url: "",
  });
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (trip) {
      setForm({
        name: trip.name || "",
        destination: trip.destination || "",
        description: trip.description || "",
        start_date: trip.start_date || "",
        end_date: trip.end_date || "",
        currency: trip.currency || "USD",
        currency_symbol: trip.currency_symbol || "$",
        background_image_url: trip.background_image_url || "",
      });
    }
  }, [trip]);

  const update = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleCurrency = (code) => {
    const c = CURRENCIES.find((c) => c.code === code);
    setForm((f) => ({ ...f, currency: code, currency_symbol: c?.symbol || "$" }));
  };

  const handleBackground = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      update("background_image_url", file_url);
    } catch (err) {
      console.error(err);
    }
    setUploading(false);
  };

  const handleSubmit = async () => {
    if (!form.name.trim()) return;
    setLoading(true);
    try {
      const res = await base44.functions.invoke("updateTrip", {
        trip_id: trip.id,
        payload: {
          name: form.name.trim(),
          destination: form.destination.trim(),
          description: form.description.trim(),
          start_date: form.start_date || null,
          end_date: form.end_date || null,
          currency: form.currency,
          currency_symbol: form.currency_symbol,
          background_image_url: form.background_image_url || null,
        },
      });
      if (res.status >= 400) throw new Error(res.data?.error || "Failed");
      onSaved();
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Trip</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label htmlFor="edit-name">Trip Name *</Label>
            <Input
              id="edit-name"
              value={form.name}
              onChange={(e) => update("name", e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="edit-dest">Destination</Label>
            <Input
              id="edit-dest"
              value={form.destination}
              onChange={(e) => update("destination", e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="edit-desc">Description</Label>
            <Textarea
              id="edit-desc"
              value={form.description}
              onChange={(e) => update("description", e.target.value)}
              rows={2}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="edit-start">Start Date</Label>
              <Input
                id="edit-start"
                type="date"
                value={form.start_date}
                onChange={(e) => update("start_date", e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="edit-end">End Date</Label>
              <Input
                id="edit-end"
                type="date"
                value={form.end_date}
                onChange={(e) => update("end_date", e.target.value)}
              />
            </div>
          </div>
          <div>
            <Label htmlFor="edit-currency">Currency</Label>
            <Select value={form.currency} onValueChange={handleCurrency}>
              <SelectTrigger id="edit-currency">
                <SelectValue placeholder="Select currency" />
              </SelectTrigger>
              <SelectContent>
                {CURRENCIES.map((c) => (
                  <SelectItem key={c.code} value={c.code}>
                    {c.code} ({c.symbol})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Trip Background Photo</Label>
            <p className="text-xs text-muted-foreground mb-2">
              Embeds behind the trip page header.
            </p>
            {form.background_image_url ? (
              <div className="relative rounded-xl overflow-hidden border border-border">
                <Image
                  src={form.background_image_url}
                  alt="Background"
                  className="w-full h-32 object-cover"
                  fittingType="fill"
                />
                <button
                  onClick={() => update("background_image_url", "")}
                  className="absolute top-2 right-2 px-2 py-1 rounded-lg bg-black/60 text-white text-xs"
                >
                  Remove
                </button>
              </div>
            ) : (
              <div className="h-32 rounded-xl border-2 border-dashed border-border flex items-center justify-center text-muted-foreground">
                <ImageIcon className="w-6 h-6" />
              </div>
            )}
            <label className="mt-2 flex items-center justify-center gap-2 p-2 rounded-lg border border-border cursor-pointer hover:bg-secondary text-sm">
              {uploading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Upload className="w-4 h-4" />
              )}
              {uploading ? "Uploading..." : "Upload background"}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleBackground}
              />
            </label>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={loading || !form.name.trim()}>
            {loading ? "Saving..." : "Save Changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}