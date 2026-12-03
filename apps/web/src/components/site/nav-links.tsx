"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Bot, LayoutGrid, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/providers/auth-provider";

const LINKS = [
  { href: "/workers", key: "findWorkers", icon: Search },
  { href: "/services", key: "services", icon: LayoutGrid },
] as const;

// Only for logged-in users with a normal account (your decision: AI needs a login).
const AI_LINK = { href: "/assistant", key: "aiAssistant", icon: Bot } as const;

// Public navbar links. On small screens only the icon shows (the label stays for screen readers).
export function NavLinks() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const { status, user } = useAuth();
  const showAi = status === "ready" && !!user?.roles.includes("customer");
  const links = showAi ? [AI_LINK, ...LINKS] : LINKS;

  return (
    <nav className="flex items-center gap-1 rounded-full sm:border sm:bg-card sm:p-1 sm:shadow-xs">
      {links.map(({ href, key, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-1.5 rounded-full px-2 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground sm:px-4",
              active && "bg-brand-indigo text-white hover:bg-brand-indigo hover:text-white",
            )}
          >
            <Icon className="size-4" />
            <span className="sr-only md:not-sr-only">{t(key)}</span>
          </Link>
        );
      })}
    </nav>
  );
}
