import React, { useState } from "react";
import { Tag, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";

const COLORS = ["orange", "blue", "green", "yellow", "pink", "purple", "teal"];
const COLOR_MAP = {
  orange: "bg-orange-100 text-orange-700 border-orange-200",
  blue: "bg-blue-100 text-blue-700 border-blue-200",
  green: "bg-green-100 text-green-700 border-green-200",
  yellow: "bg-yellow-100 text-yellow-700 border-yellow-200",
  pink: "bg-pink-100 text-pink-700 border-pink-200",
  purple: "bg-purple-100 text-purple-700 border-purple-200",
  teal: "bg-teal-100 text-teal-700 border-teal-200",
};

export default function SubgroupManager({ subgroups, tripId, onChanged }) {
  const [name, setName] = useState("");
  const [color, setColor] = useState("orange");
  const [loading, setLoading] = useState(false);

  const handleAdd = async () => {
    if (!name.trim()) return;
    setLoading(true);
    try {
      await base44.entities.Subgroup.create({
        name: name.trim(),
        trip_id: tripId,
        color,
        icon: "Tag",
      });
      setName("");
      onChanged();
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  const handleDelete = async (id) => {
    try {
      await base44.entities.Subgroup.delete(id);
      onChanged();
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New subgroup (e.g. Food)"
          onKeyDown={(e) => e.key === "Enter" && handleAdd()}
        />
        <Button onClick={handleAdd} disabled={loading || !name.trim()} size="icon">
          <Plus className="w-4 h-4" />
        </Button>
      </div>
      <div className="flex gap-2 flex-wrap">
        {COLORS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setColor(c)}
            className={`w-7 h-7 rounded-full border-2 transition-all ${
              color === c ? "ring-2 ring-offset-2 ring-primary scale-110" : ""
            } ${COLOR_MAP[c]}`}
          />
        ))}
      </div>
      <div className="space-y-2">
        {subgroups.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-4">
            No subgroups yet. Create categories like Food, Lodging, Transport...
          </p>
        )}
        {subgroups.map((sg) => (
          <div
            key={sg.id}
            className={`flex items-center justify-between px-3 py-2 rounded-xl border ${COLOR_MAP[sg.color] || COLOR_MAP.orange}`}
          >
            <div className="flex items-center gap-2">
              <Tag className="w-4 h-4" />
              <span className="font-medium">{sg.name}</span>
            </div>
            <button
              onClick={() => handleDelete(sg.id)}
              className="opacity-60 hover:opacity-100"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}