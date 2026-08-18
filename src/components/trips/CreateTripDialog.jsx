import React, { useState } from "react";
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
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { base44 } from "@/api/base44Client";
import { DEFAULT_CATEGORIES } from "@/lib/defaultCategories";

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

export default function CreateTripDialog({ open, onClose, onCreated, user }) {
  const [form, setForm] = useState({
    name: "",
    destination: "",
    description: "",
    start_date: "",
    end_date: "",
    currency: "USD",
    currency_symbol: "$",
  });
  const [loading, setLoading] = useState(false);

  const update = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleCurrency = (code) => {
    const c = CURRENCIES.find((c) => c.code === code);
    setForm((f) => ({ ...f, currency: code, currency_symbol: c?.symbol || "$" }));
  };

  const handleSubmit = async () => {
    if (!form.name.trim()) return;
    setLoading(true);
    try {
      const inviteCode = Math.random().toString(36).substring(2, 8).toUpperCase();
      const trip = await base44.entities.Trip.create({
        ...form,
        split_method: "equal",
        invite_code: inviteCode,
      });
      await base44.entities.TripMember.create({
        trip_id: trip.id,
        user_id: user.id,
        user_name: user.display_name || user.full_name || user.email,
        user_email: user.email,
        role: "admin",
      });
      await base44.entities.Subgroup.bulkCreate(
        DEFAULT_CATEGORIES.map((c) => ({
          name: c.name,
          trip_id: trip.id,
          color: c.color,
          icon: c.icon,
          member_ids: [user.id],
        }))
      );
      onCreated(trip);
      setForm({
        name: "",
        destination: "",
        description: "",
        start_date: "",
        end_date: "",
        currency: "USD",
        currency_symbol: "$",
      });
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Create a New Trip</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label htmlFor="trip-name">Trip Name *</Label>
            <Input
              id="trip-name"
              value={form.name}
              onChange={(e) => update("name", e.target.value)}
              placeholder="Summer in Bali"
            />
          </div>
          <div>
            <Label htmlFor="trip-dest">Destination</Label>
            <Input
              id="trip-dest"
              value={form.destination}
              onChange={(e) => update("destination", e.target.value)}
              placeholder="Bali, Indonesia"
            />
          </div>
          <div>
            <Label htmlFor="trip-desc">Description</Label>
            <Textarea
              id="trip-desc"
              value={form.description}
              onChange={(e) => update("description", e.target.value)}
              placeholder="A two-week adventure..."
              rows={2}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="trip-start">Start Date</Label>
              <Input
                id="trip-start"
                type="date"
                value={form.start_date}
                onChange={(e) => update("start_date", e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="trip-end">End Date</Label>
              <Input
                id="trip-end"
                type="date"
                value={form.end_date}
                onChange={(e) => update("end_date", e.target.value)}
              />
            </div>
          </div>
          <div>
            <Label htmlFor="trip-currency">Currency</Label>
            <Select value={form.currency} onValueChange={handleCurrency}>
              <SelectTrigger id="trip-currency" className="h-10">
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
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={loading || !form.name.trim()}>
            {loading ? "Creating..." : "Create Trip"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}