import React from "react";
import { Crown, User } from "lucide-react";

export default function MemberList({ members }) {
  return (
    <div className="space-y-2">
      {members.map((m) => (
        <div
          key={m.id}
          className="flex items-center gap-3 p-3 rounded-xl bg-card border border-border"
        >
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white font-bold">
            {(m.user_name || "?").charAt(0).toUpperCase()}
          </div>
          <div className="flex-1">
            <p className="font-medium text-foreground">{m.user_name}</p>
            {m.user_email && (
              <p className="text-xs text-muted-foreground">{m.user_email}</p>
            )}
          </div>
          {m.role === "admin" ? (
            <span className="flex items-center gap-1 text-xs font-medium text-primary bg-primary/10 px-2 py-1 rounded-full">
              <Crown className="w-3 h-3" />
              Admin
            </span>
          ) : (
            <User className="w-4 h-4 text-muted-foreground" />
          )}
        </div>
      ))}
    </div>
  );
}