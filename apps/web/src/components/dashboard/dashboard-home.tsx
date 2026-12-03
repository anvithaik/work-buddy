"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  Bot,
  CalendarClock,
  ClipboardCheck,
  ClipboardList,
  Flag,
  Heart,
  Inbox,
  LayoutGrid,
  Search,
  Sparkles,
  Users,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/providers/auth-provider";
import { AdminStatsCard } from "@/components/admin/admin-stats";
import { WorkerApplicationsCard } from "@/components/admin/worker-applications-card";
import { ModeSwitch } from "./mode-switch";

// Which dashboard is showing: the common user dashboard, the worker side, or admin.
export type DashboardKind = "user" | "worker" | "admin";

// Shortcuts on the user dashboard and on the worker side.
const quickLinks = {
  user: [
    { href: "/assistant", key: "aiAssistant", icon: Bot },
    { href: "/workers", key: "findWorkers", icon: Search },
    { href: "/dashboard/requests", key: "myRequests", icon: ClipboardList },
    { href: "/dashboard/favorites", key: "savedWorkers", icon: Heart },
  ],
  worker: [
    { href: "/worker/requests", key: "incomingRequests", icon: Inbox },
    { href: "/worker/availability", key: "availability", icon: CalendarClock },
  ],
  admin: [
    { href: "/admin/workers", key: "adminWorkers", icon: ClipboardCheck },
    { href: "/admin/users", key: "adminUsers", icon: Users },
    { href: "/admin/reports", key: "adminReports", icon: Flag },
    { href: "/admin/categories", key: "adminCategories", icon: LayoutGrid },
    { href: "/admin/requests", key: "adminRequests", icon: ClipboardList },
  ],
} as const;

// First version of every dashboard: a welcome + Switch to Worker/Customer + account details.
// Real dashboard features arrive in later phases.
export function DashboardHome({ kind }: { kind: DashboardKind }) {
  const t = useTranslations("dashboard");
  const tAuth = useTranslations("auth");
  const { user } = useAuth();
  if (!user) return null; // RequireRole guarantees a user; this keeps TypeScript happy

  const intro = {
    user: t("userIntro"),
    worker: t("workerIntro"),
    admin: t("adminIntro"),
  }[kind];
  const rows = [
    { label: t("name"), value: user.name },
    { label: t("email"), value: user.email },
    { label: t("phone"), value: user.phone ?? t("notProvided") },
    {
      label: t("role"),
      value: user.roles.map((r) => t(`roles.${r}`)).join(" · "),
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:px-6">
      <div className="relative overflow-hidden rounded-3xl bg-linear-to-br from-brand-ink via-brand-ink-light to-brand-indigo p-6 text-white shadow-lg shadow-brand-indigo/20 sm:p-8">
        <div className="pointer-events-none absolute -top-16 -right-10 size-56 rounded-full bg-brand-coral/25 blur-3xl" />
        <p className="relative text-sm font-medium text-brand-coral">
          {
            {
              user: t("title"),
              worker: t("workerMode"),
              admin: t("roles.admin"),
            }[kind]
          }
        </p>
        <h1 className="relative mt-1 text-2xl font-bold sm:text-3xl">
          {tAuth("welcome", { name: user.name })}
        </h1>
      </div>

      <Alert>
        <Sparkles className="text-brand-indigo" />
        <AlertDescription>{intro}</AlertDescription>
      </Alert>

      {quickLinks[kind].length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {quickLinks[kind].map(({ href, key, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="flex items-center gap-4 rounded-2xl border bg-card p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-brand-indigo/40 hover:shadow-md"
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-indigo/10 text-brand-indigo">
                <Icon className="size-5" />
              </span>
              <span className="flex flex-col">
                <span className="font-medium">{t(`quick.${key}.title`)}</span>
                <span className="text-sm text-muted-foreground">
                  {t(`quick.${key}.desc`)}
                </span>
              </span>
            </Link>
          ))}
        </div>
      )}

      {kind === "admin" && (
        <>
          <AdminStatsCard />
          <WorkerApplicationsCard />
        </>
      )}

      {/* Switch card + account details side by side on wide screens */}
      <div
        className={
          kind === "admin" ? "" : "grid items-start gap-6 lg:grid-cols-2"
        }
      >
        {kind !== "admin" && <ModeSwitch user={user} side={kind} />}

        <Card>
          <CardHeader>
            <CardTitle>{t("accountTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-3 sm:grid-cols-[10rem_1fr]">
              {rows.map((row) => (
                <div key={row.label} className="contents">
                  <dt className="text-sm text-muted-foreground">{row.label}</dt>
                  <dd className="font-medium break-all">{row.value}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
