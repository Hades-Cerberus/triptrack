import React from "react";
import { Crown, Shield, UserPlus, User } from "lucide-react";
import MemberAvatar from "@/components/trips/MemberAvatar";

export default function MemberList({ members }) {
  return (
    <div className="space-y-2">
      {members.map((m) => {
        const isPending = m.status === "pending" || m.status === "invited";
        return (
          <div
            key={m.id}
            className={`flex items-center gap-3 p-3 rounded-xl border ${
              isPending
                ? "bg-secondary/40 border-dashed border-border"
                : "bg-card border-border"
            }`}
          >
            {isPending ? (
              <div className="w-10 h-10 rounded-full border-2 border-dashed border-muted-foreground/40 flex items-center justify-center text-muted-foreground">
                <UserPlus className="w-4 h-4" />
              </div>
            ) : (
              <MemberAvatar name={m.user_name} avatarUrl={m.avatar_url} className={m.status === "ghost" ? "w-10 h-10 grayscale opacity-60" : undefined} />
            )}
            <div className="flex-1 min-w-0">
              <p
                className={`font-medium ${
                  isPending ? "text-muted-foreground" : "text-foreground"
                }`}
              >
                {m.user_name}
              </p>
              {m.user_email && (
                <p className="text-xs text-muted-foreground truncate">{m.user_email}</p>
              )}
            </div>
            {m.role === "admin" && (
              <span className="flex items-center gap-1 text-xs font-medium text-primary bg-primary/10 px-2 py-1 rounded-full">
                <Crown className="w-3 h-3" /> Admin
              </span>
            )}
            {m.role === "co_admin" && (
              <span className="flex items-center gap-1 text-xs font-medium text-accent bg-accent/10 px-2 py-1 rounded-full">
                <Shield className="w-3 h-3" /> Co-admin
              </span>
            )}
            {isPending && (
              <span className="text-xs text-muted-foreground bg-muted px-2 py-1 rounded-full">
                Pending
              </span>
            )}
            {m.status === "guest" && (
              <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground bg-muted px-2 py-1 rounded-full">
                <User className="w-3 h-3" /> Guest
              </span>
            )}
            {m.status === "ghost" && (
              <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground bg-muted px-2 py-1 rounded-full">
                <User className="w-3 h-3" /> Removed
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}