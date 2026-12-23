"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  MessageCircle,
  Users,
  Phone,
  Video,
  Calendar,
  Bell,
  Folder,
  Settings,
  ShieldCheck,
  LogOut,
  Moon,
  Sun,
} from "lucide-react";
import { signOut } from "@/lib/auth-actions";
import { useTheme } from "../theme-provider";
import { cn } from "@platform/ui";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/chats", label: "Chats", icon: MessageCircle },
  { href: "/contacts", label: "Contacts", icon: Users },
  { href: "/calls", label: "Calls", icon: Phone },
  { href: "/meetings", label: "Meetings", icon: Video },
  { href: "/calendar", label: "Calendar", icon: Calendar },
  { href: "/reminders", label: "Reminders", icon: Bell },
  { href: "/files", label: "Files", icon: Folder },
  { href: "/settings", label: "Settings", icon: Settings },
  { href: "/admin", label: "Admin", icon: ShieldCheck },
];

export function Sidebar({ user }: { user: { email: string; displayName: string; avatarUrl: string | null } }) {
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-black/5 bg-neutral-50 dark:border-white/10 dark:bg-surface-dark">
      <div className="flex items-center gap-2 px-5 py-5">
        <div className="h-8 w-8 rounded-xl bg-brand-600" />
        <span className="text-lg font-semibold">Altus Chat</span>
      </div>

      <nav className="flex-1 space-y-1 px-3">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-brand-600 text-white"
                  : "text-current/70 hover:bg-black/5 dark:hover:bg-white/10"
              )}
            >
              <Icon size={18} />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="space-y-2 border-t border-black/5 px-3 py-3 dark:border-white/10">
        <button
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-current/70 hover:bg-black/5 dark:hover:bg-white/10"
        >
          {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
          Toggle theme
        </button>

        <div className="flex items-center gap-3 px-3 py-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-700 dark:bg-brand-900/40 dark:text-brand-200">
            {user.displayName.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{user.displayName}</p>
            <p className="truncate text-xs text-current/50">{user.email}</p>
          </div>
        </div>

        <form action={signOut}>
          <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-current/70 hover:bg-black/5 dark:hover:bg-white/10">
            <LogOut size={18} />
            Sign out
          </button>
        </form>
      </div>
    </aside>
  );
}
