import React from "react";
import { Link, useLocation } from "react-router-dom";
import { Home as HomeIcon, Compass, User } from "lucide-react";

const AUTH_PATHS = ["/login", "/register", "/forgot-password", "/reset-password", "/share"];
const HIDDEN_PATTERNS = [/^\/trip\/[^/]+\/(add|edit)/];

const TABS = [
  { to: "/", label: "Home", icon: HomeIcon },
  { to: "/join", label: "Join Trip", icon: Compass },
  { to: "/profile", label: "Profile", icon: User },
];

export default function BottomTabBar() {
  const { pathname } = useLocation();
  if (AUTH_PATHS.includes(pathname)) return null;
  if (HIDDEN_PATTERNS.some((re) => re.test(pathname))) return null;

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-50 bg-background/95 backdrop-blur border-t border-border"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      aria-label="Primary navigation"
    >
      <div className="max-w-2xl mx-auto flex items-stretch justify-around">
        {TABS.map((t) => {
          const active = pathname === t.to;
          const Icon = t.icon;
          return (
            <Link
              key={t.to}
              to={t.to}
              aria-label={t.label}
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 flex-1 min-h-[44px] min-w-[44px] py-2 text-xs font-medium transition-colors ${
                active ? "text-primary" : "text-muted-foreground"
              }`}
            >
              <span className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-full transition-colors ${active ? "bg-primary/10" : ""}`}>
                <Icon className="w-5 h-5" />
                <span>{t.label}</span>
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}