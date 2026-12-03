"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  ArrowLeftRight,
  CalendarClock,
  ClipboardList,
  Heart,
  Inbox,
  LayoutDashboard,
  LogOut,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/providers/auth-provider";
import { homePath, type AppUser } from "@/lib/types";

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

// "Switch to Worker" / "Switch to Customer" in the menu (admins don't have this).
function SwitchItem({
  user,
  onWorkerSide,
}: {
  user: AppUser;
  onWorkerSide: boolean;
}) {
  const t = useTranslations("dashboard");
  if (user.roles.includes("admin")) return null;
  // Not approved yet → the worker application page; approved → the worker side.
  const href = onWorkerSide
    ? "/dashboard"
    : user.roles.includes("worker")
      ? "/worker"
      : "/become-worker";
  return (
    <DropdownMenuItem asChild>
      <Link href={href}>
        <ArrowLeftRight />
        {onWorkerSide ? t("switchToCustomer") : t("switchToWorker")}
      </Link>
    </DropdownMenuItem>
  );
}

// Right side of the navbar: Login/Register buttons, or the account menu.
export function UserMenu() {
  const t = useTranslations("nav");
  const tRoles = useTranslations("dashboard.roles");
  const { status, user, logout } = useAuth();
  const router = useRouter();
  // Is the worker side open right now? (/worker or anything under /worker/ — but NOT the public /workers search)
  const pathname = usePathname();
  const onWorkerSide =
    pathname === "/worker" || pathname.startsWith("/worker/");

  if (status === "loading")
    return <div className="size-8 animate-pulse rounded-full bg-muted" />;

  if (status !== "ready" || !user) {
    return (
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/login">{t("login")}</Link>
        </Button>
        <Button
          asChild
          size="sm"
          className="bg-brand-coral text-brand-ink hover:bg-brand-coral/85"
        >
          <Link href="/register">{t("register")}</Link>
        </Button>
      </div>
    );
  }

  async function onLogout() {
    try {
      // Go home first, so dashboard guards don't bounce us to /login.
      router.push("/");
      await logout();
      toast.success(t("loggedOut"));
    } catch (err) {
      console.error("[auth] Logout failed:", err);
      toast.error(String(err));
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-lg"
          className="rounded-full"
          aria-label={t("openMenu")}
        >
          <Avatar>
            {user.photoUrl && (
              <AvatarImage src={user.photoUrl} alt={user.name} />
            )}
            <AvatarFallback className="bg-brand-indigo/10 text-brand-indigo">
              {initials(user.name)}
            </AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>
          <div className="font-medium">{user.name}</div>
          <div className="text-xs font-normal text-muted-foreground">
            {user.roles.includes("admin")
              ? tRoles("admin")
              : onWorkerSide
                ? tRoles("worker")
                : user.email}
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href={homePath(user)}>
            <LayoutDashboard />
            {t("dashboard")}
          </Link>
        </DropdownMenuItem>
        {/* Worker side: incoming requests + availability. Customer side: my requests + saved. */}
        {!user.roles.includes("admin") &&
          (onWorkerSide
            ? [
                {
                  href: "/worker/requests",
                  icon: Inbox,
                  label: t("incomingRequests"),
                },
                {
                  href: "/worker/availability",
                  icon: CalendarClock,
                  label: t("availability"),
                },
              ]
            : [
                {
                  href: "/dashboard/requests",
                  icon: ClipboardList,
                  label: t("myRequests"),
                },
                {
                  href: "/dashboard/favorites",
                  icon: Heart,
                  label: t("savedWorkers"),
                },
              ]
          ).map(({ href, icon: Icon, label }) => (
            <DropdownMenuItem key={href} asChild>
              <Link href={href}>
                <Icon />
                {label}
              </Link>
            </DropdownMenuItem>
          ))}
        <SwitchItem user={user} onWorkerSide={onWorkerSide} />
        <DropdownMenuItem onSelect={() => void onLogout()}>
          <LogOut />
          {t("logout")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
