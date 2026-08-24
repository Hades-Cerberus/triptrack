import React, { useState } from "react";
import { Tag, Plus, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";
import { isParticipantMember, getAmountPaid } from "@/lib/splitCalculator";
import { SUBGROUP_COLORS, DEFAULT_SUBGROUP_COLOR, subgroupColorClasses } from "@/lib/subgroupColors";

export default function SubgroupManager({ subgroups, tripId, members, expenses = [], currencySymbol = "$", onChanged, readOnly }) {
  const [name, setName] = useState("");
  const [color, setColor] = useState(DEFAULT_SUBGROUP_COLOR);
  const [loading, setLoading] = useState(false);
  const [expandedId, setExpandedId] = useState(null);

  const claimedMembers = members.filter(isParticipantMember);
  const sym = currencySymbol;

  const totalFor = (sgId) =>
    (expenses || [])
      .filter((e) => e.subgroup_id === sgId && !e.soft_deleted)
      .reduce((s, e) => s + getAmountPaid(e), 0);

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

  return (
    <div className="space-y-4">
      {!readOnly && (
      <>
      <div className="flex gap-2">
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New category (e.g. Food)"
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
        New categories start with everyone included. Tap a category to choose who
        participates — expenses in it will split only among those people.
      </p>
      </>
      )}
      {subgroups.length === 0 && (
        <p className="text-sm text-muted-foreground text-center py-4">
          No categories yet. Create categories like Food, Lodging, Transport…
        </p>
      )}
      <div className="grid grid-cols-2 gap-3">
        {subgroups.map((sg) => {
          const memberIds = sg.member_ids || [];
          const expanded = expandedId === sg.id;
          return (
            <div
              key={sg.id}
              className="rounded-2xl bg-card border border-border shadow-sm overflow-hidden"
            >
              <button
                onClick={() => setExpandedId(expanded ? null : sg.id)}
                className="w-full p-3 text-left"
              >
                <div className="flex items-start justify-between">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center ${subgroupColorClasses(sg.color)}`}
                  >
                    <Tag className="w-4 h-4" />
                  </div>
                  {!readOnly && (
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(sg.id);
                      }}
                      className="text-muted-foreground/50 hover:text-destructive p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>
                <p className="font-semibold text-foreground mt-2 truncate">{sg.name}</p>
                <p className="text-sm font-bold text-foreground mt-0.5">
                  {sym}{totalFor(sg.id).toFixed(2)}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                  <Users className="w-3 h-3" />
                  {memberIds.length} member{memberIds.length === 1 ? "" : "s"}
                </p>
              </button>
              {expanded && (
                <div className="px-3 pb-3 pt-1 border-t border-border/60 space-y-1.5">
                  <p className="text-xs font-medium text-muted-foreground mb-1">
                    Who shares expenses here?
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
                            ? "border-primary/30 bg-primary/5"
                            : "border-transparent bg-secondary/40 opacity-60"
                        }`}
                      >
                        <div className="w-7 h-7 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white font-bold text-xs">
                          {(m.user_name || "?").charAt(0).toUpperCase()}
                        </div>
                        <span className="text-sm font-medium flex-1 text-left text-foreground">
                          {m.user_name}
                        </span>
                        {active && (
                          <div className="w-4 h-4 rounded-full bg-positive flex items-center justify-center">
                            <svg className="w-2.5 h-2.5 text-positive-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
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