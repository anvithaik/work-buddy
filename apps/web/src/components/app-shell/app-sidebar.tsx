"use client";

import { useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  ArrowLeftRight,
  Bot,
  ChevronRight,
  CalendarClock,
  ClipboardCheck,
  ClipboardList,
  Flag,
  Globe,
  Heart,
  Inbox,
  LayoutDashboard,
  LayoutGrid,
  MessageCircle,
  Search,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Logo } from "@/components/site/logo";
import { UserAvatar } from "@/components/site/user-avatar";
import { cn } from "@/lib/utils";
import { useAuth } from "@/providers/auth-provider";
import type { AppUser } from "@/lib/types";

// Which panel the sidebar is showing.
export type PanelSide = "user" | "worker" | "admin";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean; // the panel's home page: only active on that exact URL
}

// /messages and /assistant are shared by customers and workers, so remember which side
// the user came from and keep showing that side's menu there.
const SIDE_KEY = "wb-panel-side";

// sessionStorage is read with useSyncExternalStore: nothing on the server,
// the stored value in the browser (no hydration mismatch).
const noSubscribe = () => () => {};
const readStoredSide = () => sessionStorage.getItem(SIDE_KEY);
const serverSide = () => null;

export function usePanelSide(user: AppUser | null): PanelSide {
  const pathname = usePathname();
  const stored = useSyncExternalStore(noSubscribe, readStoredSide, serverSide);
  const onWorker = pathname === "/worker" || pathname.startsWith("/worker/");
  const onUser = pathname === "/dashboard" || pathname.startsWith("/dashboard/");

  useEffect(() => {
    if (onWorker || onUser) sessionStorage.setItem(SIDE_KEY, onWorker ? "worker" : "user");
  }, [onWorker, onUser]);

  if (user?.roles.includes("admin")) return "admin";
  if (onWorker) return "worker";
  if (onUser) return "user";
  // Only approved workers can see the worker menu on /messages or /assistant.
  return stored === "worker" && user?.roles.includes("worker") ? "worker" : "user";
}

function useNavItems(side: PanelSide): NavItem[] {
  const t = useTranslations("nav");
  const tQuick = useTranslations("dashboard.quick");
  const tChat = useTranslations("chat");

  if (side === "admin") {
    return [
      { href: "/admin", label: t("dashboard"), icon: LayoutDashboard, exact: true },
      { href: "/admin/workers", label: tQuick("adminWorkers.title"), icon: ClipboardCheck },
      { href: "/admin/users", label: tQuick("adminUsers.title"), icon: Users },
      { href: "/admin/requests", label: tQuick("adminRequests.title"), icon: ClipboardList },
      { href: "/admin/reports", label: tQuick("adminReports.title"), icon: Flag },
      { href: "/admin/categories", label: tQuick("adminCategories.title"), icon: LayoutGrid },
    ];
  }
  if (side === "worker") {
    return [
      { href: "/worker", label: t("dashboard"), icon: LayoutDashboard, exact: true },
      { href: "/worker/requests", label: t("incomingRequests"), icon: Inbox },
      { href: "/worker/availability", label: t("availability"), icon: CalendarClock },
      { href: "/messages", label: tChat("messages"), icon: MessageCircle },
      { href: "/assistant", label: t("aiAssistant"), icon: Bot },
    ];
  }
  return [
    { href: "/dashboard", label: t("dashboard"), icon: LayoutDashboard, exact: true },
    { href: "/dashboard/requests", label: t("myRequests"), icon: ClipboardList },
    { href: "/dashboard/favorites", label: t("savedWorkers"), icon: Heart },
    { href: "/messages", label: tChat("messages"), icon: MessageCircle },
    { href: "/assistant", label: t("aiAssistant"), icon: Bot },
    { href: "/workers", label: t("findWorkers"), icon: Search },
  ];
}

// The menu inside the sidebar. Used by the desktop sidebar and the mobile drawer.
// onNavigate lets the mobile drawer close itself after a link is clicked.
export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const t = useTranslations("nav");
  const tDash = useTranslations("dashboard");
  const { user } = useAuth();
  const pathname = usePathname();
  const side = usePanelSide(user);
  const items = useNavItems(side);

  const sideLabel = {
    user: tDash("title"),
    worker: tDash("workerMode"),
    admin: tDash("roles.admin"),
  }[side];

  // "Switch to Worker" (or to the application page) / "Switch to Customer".
  const switchHref =
    side === "worker"
      ? "/dashboard"
      : user?.roles.includes("worker")
        ? "/worker"
        : "/become-worker";

  return (
    <div className="flex h-full flex-col gap-6 overflow-y-auto p-4">
      <div className="px-2 pt-1">
        <Logo />
      </div>

      <div className="flex flex-col gap-1">
        <p className="px-3 pb-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          {sideLabel}
        </p>
        <nav className="flex flex-col gap-1">
          {items.map(({ href, label, icon: Icon, exact }) => {
            const active = exact
              ? pathname === href
              : pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                  active &&
                    "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm shadow-brand-indigo/25 hover:bg-sidebar-primary hover:text-sidebar-primary-foreground",
                )}
              >
                <Icon className="size-4.5" />
                {label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="mt-auto flex flex-col gap-2">
        {/* Profile: who is logged in → click for the full profile (/account) */}
        {user && (
          <Link
            href="/account"
            onClick={onNavigate}
            aria-current={pathname === "/account" ? "page" : undefined}
            className={cn(
              "group flex items-center gap-3 rounded-xl border border-sidebar-border bg-card p-3 transition-colors hover:border-brand-indigo/40",
              pathname === "/account" && "border-brand-indigo ring-2 ring-brand-indigo/20",
            )}
          >
            <UserAvatar user={user} className="size-9" />
            <span className="flex min-w-0 flex-1 flex-col text-xs text-muted-foreground">
              <span className="truncate text-sm font-medium text-sidebar-foreground">{user.name}</span>
              <span className="truncate">{user.roles.map((r) => tDash(`roles.${r}`)).join(" · ")}</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
          </Link>
        )}
        {user && side !== "admin" && (
          <Link
            href={switchHref}
            onClick={onNavigate}
            className="flex items-center gap-3 rounded-xl bg-linear-to-br from-brand-ink to-brand-ink-light p-3 text-sm font-medium text-white shadow-md transition-opacity hover:opacity-90"
          >
            <span className="grid size-8 place-items-center rounded-lg bg-brand-coral text-brand-ink">
              <ArrowLeftRight className="size-4" />
            </span>
            {side === "worker" ? tDash("switchToCustomer") : tDash("switchToWorker")}
          </Link>
        )}
        <Link
          href="/"
          onClick={onNavigate}
          className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        >
          <Globe className="size-4.5" />
          {t("backToSite")}
        </Link>
      </div>
    </div>
  );
}
