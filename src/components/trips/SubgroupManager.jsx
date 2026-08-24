import React, { useState } from "react";
import { Tag, Plus, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";
import { isParticipantMember } from "@/lib/splitCalculator";
import { SUBGROUP_COLORS, DEFAULT_SUBGROUP_COLOR, subgroupColorClasses } from "@/lib/subgroupColors";

export default function SubgroupManager({ subgroups, tripId, members, onChanged, readOnly }) {
  const [name, setName] = useState("");
  const [color, setColor] = useState(DEFAULT_SUBGROUP_COLOR);
  const [loading, setLoading] = useState(false);
  const [expandedId, setExpandedId] = useState(null);

  const claimedMembers = members.filter(isParticipantMember);

  const handleAdd = async () => {
    if (!name.trim()) return;
    setLoading(true);
    try {
      const res = await base44.functions.invoke("createSubgroup", {
        name: name.trim(),
        trip_id: tripId,
        color,
        icon: "Tag",
        member_ids: claimedMembers.map((m) => m.user_id),
      });
      if (res.status >= 400) throw new Error(res.data?.error || "Failed");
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

  const toggleMember = async (sg, userId) => {
    const current = sg.member_ids || [];
    const next = current.includes(userId)
      ? current.filter((u) => u !== userId)
      : [...current, userId];
    try {
      await base44.entities.Subgroup.update(sg.id, { member_ids: next });
      onChanged();
    } catch (e) {
      console.error(e);
    }
  };

  const getMemberName = (uid) =>
    claimedMembers.find((m) => m.user_id === uid)?.user_name || "?";

  return (
    <div className="space-y-4">
      {!readOnly && (
      <>
      <div className="flex gap-2">
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New subgroup (e.g. Alcohol)"
          onKeyDown={(e) => e.key === "Enter" && handleAdd()}
        />
        <Button onClick={handleAdd} disabled={loading || !name.trim()} size="icon">
          <Plus className="w-4 h-4" />
        </Button>
      </div>
      <div className="flex gap-2 flex-wrap">
        {SUBGROUP_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setColor(c)}
            className={`w-7 h-7 rounded-full border-2 transition-all ${
              color === c ? "ring-2 ring-offset-2 ring-primary scale-110" : ""
            } ${subgroupColorClasses(c)}`}
          />
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        New subgroups start with everyone included. Tap a subgroup to choose who
        participates — expenses in it will split only among those people.
      </p>
      </>
      )}
      <div className="space-y-2">
        {subgroups.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-4">
            No subgroups yet. Create categories like Food, Lodging, Alcohol...
          </p>
        )}
        {subgroups.map((sg) => {
          const memberIds = sg.member_ids || [];
          const expanded = expandedId === sg.id;
          return (
            <div
              key={sg.id}
              className={`rounded-xl border overflow-hidden ${subgroupColorClasses(sg.color)}`}
            >
              <button
                onClick={() => setExpandedId(expanded ? null : sg.id)}
                className="w-full flex items-center justify-between px-3 py-2.5"
              >
                <div className="flex items-center gap-2">
                  <Tag className="w-4 h-4" />
                  <span className="font-medium">{sg.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="flex items-center gap-1 text-xs opacity-80">
                    <Users className="w-3 h-3" />
                    {memberIds.length}
                  </span>
                  {!readOnly && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(sg.id);
                    }}
                    className="opacity-60 hover:opacity-100"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  )}
                </div>
              </button>
              {expanded && (
                <div className="px-3 pb-3 pt-1 bg-white/40 space-y-1.5">
                  <p className="text-xs font-medium opacity-70 mb-1">
                    Who shares expenses in this subgroup?
                  </p>
                  {claimedMembers.map((m) => {
                    const active = memberIds.includes(m.user_id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => toggleMember(sg, m.user_id)}
                        className={`w-full flex items-center gap-2 p-2 rounded-lg border transition-colors ${
                          active
                            ? "border-current/30 bg-white/70"
                            : "border-transparent bg-white/20 opacity-50"
                        }`}
                      >
                        <div className="w-7 h-7 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white font-bold text-xs">
                          {(m.user_name || "?").charAt(0).toUpperCase()}
                        </div>
                        <span className="text-sm font-medium flex-1 text-left">
                          {m.user_name}
                        </span>
                        {active && (
                          <div className="w-4 h-4 rounded-full bg-primary flex items-center justify-center">
                            <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                            </svg>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}