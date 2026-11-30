"use client";

import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/lib/theme";
import { BrandLogo } from "./BrandLogo";

const NAV = [
  { id: "new", label: "New Research", icon: SearchIcon },
  { id: "history", label: "Research History", icon: HistoryIcon },
  { id: "companies", label: "Companies", icon: BuildingIcon },
  { id: "reports", label: "Saved Reports", icon: ReportIcon },
  { id: "settings", label: "Settings", icon: GearIcon },
];

interface SidebarProps {
  activeNav?: string;
  onSelectNav?: (key: string) => void;
}

export function Sidebar({ activeNav = "new", onSelectNav }: SidebarProps) {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const [avatarError, setAvatarError] = useState(false);
  const name = user?.displayName ?? user?.email?.split("@")[0] ?? "You";
  const initial = name.charAt(0).toUpperCase();
  const avatarUrl = user?.photoURL || user?.providerData?.find((p) => p.photoURL)?.photoURL;

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-line bg-surface">
      <div className="px-5 py-5">
        <Link href="/" title="Back to Home Page" className="block">
          <BrandLogo />
        </Link>
      </div>

      <nav className="flex-1 px-3 py-2 space-y-1">
        {NAV.map(({ id, label, icon: Icon }) => {
          const active = activeNav === id;
          return (
            <button
              key={id}
              onClick={() => onSelectNav?.(id)}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] font-medium transition ${
                active
                  ? "bg-brand-50 text-brand font-semibold shadow-xs"
                  : "text-muted hover:bg-surface-2 hover:text-ink"
              }`}
            >
              <Icon />
              {label}
            </button>
          );
        })}
      </nav>

      <div className="px-3 pb-1">
        <button
          onClick={toggle}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] font-medium text-muted transition hover:bg-surface-2 hover:text-ink"
        >
          {theme === "dark" ? <SunIcon /> : <MoonIcon />}
          {theme === "dark" ? "Light mode" : "Dark mode"}
        </button>
      </div>

      <div className="border-t border-line p-3">
        <div className="flex items-center gap-3 rounded-lg px-2 py-2">
          {avatarUrl && !avatarError ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={avatarUrl}
              alt={name}
              referrerPolicy="no-referrer"
              onError={() => setAvatarError(true)}
              className="h-9 w-9 shrink-0 rounded-full object-cover border border-line"
            />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-semibold text-white">
              {initial}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium text-ink">{name}</div>
            <div className="truncate text-xs text-muted">{user?.email}</div>
          </div>
          <button
            onClick={() => logout()}
            title="Sign out"
            className="rounded-md p-1.5 text-muted transition hover:bg-surface-2 hover:text-danger"
          >
            <LogoutIcon />
          </button>
        </div>
      </div>
    </aside>
  );
}

/* --- icons (inline, 18px, stroke) --- */
const base = {
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};
function SearchIcon() {
  return (<svg {...base}><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></svg>);
}
function HistoryIcon() {
  return (<svg {...base}><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /><path d="M12 7v5l3 2" /></svg>);
}
function BuildingIcon() {
  return (<svg {...base}><rect x="4" y="3" width="16" height="18" rx="1.5" /><path d="M9 8h.01M15 8h.01M9 12h.01M15 12h.01M9 16h6" /></svg>);
}
function ReportIcon() {
  return (<svg {...base}><path d="M6 2h9l5 5v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1Z" /><path d="M14 2v5h5M9 13h6M9 17h6" /></svg>);
}
function GearIcon() {
  return (<svg {...base}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-2.7-1.1l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.6 1.6 0 0 0 4.6 15H4a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.1-2.7l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 2.7-1.1V4a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 2.7 1.1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0 1.1 2.7H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1Z" /></svg>);
}
function LogoutIcon() {
  return (<svg {...base}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5M21 12H9" /></svg>);
}
function MoonIcon() {
  return (<svg {...base}><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" /></svg>);
}
function SunIcon() {
  return (<svg {...base}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>);
}
