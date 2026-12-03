"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { LayoutGrid, Search } from "lucide-react";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/workers", key: "findWorkers", icon: Search },
  { href: "/services", key: "services", icon: LayoutGrid },
] as const;

// Public navbar links. On small screens only the icon shows (the label stays for screen readers).
export function NavLinks() {
  const t = useTranslations("nav");
  const pathname = usePathname();

  return (
    <nav className="flex items-center gap-1">
      {LINKS.map(({ href, key, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:px-3",
              active && "text-brand-cyan-dark dark:text-brand-cyan",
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
