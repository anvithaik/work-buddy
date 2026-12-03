"use client";

import { useTranslations } from "next-intl";
import { Sparkles } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/providers/auth-provider";
import { WorkerApplicationsCard } from "@/components/admin/worker-applications-card";
import { ModeSwitch } from "./mode-switch";

// Which dashboard is showing: the common user dashboard, the worker side, or admin.
export type DashboardKind = "user" | "worker" | "admin";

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
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      <div className="rounded-2xl bg-brand-navy p-6 text-white shadow-lg">
        <p className="text-sm text-brand-cyan">
          {
            {
              user: t("title"),
              worker: t("workerMode"),
              admin: t("roles.admin"),
            }[kind]
          }
        </p>
        <h1 className="mt-1 text-2xl font-semibold">
          {tAuth("welcome", { name: user.name })}
        </h1>
      </div>

      <Alert>
        <Sparkles className="text-brand-cyan-dark" />
        <AlertDescription>{intro}</AlertDescription>
      </Alert>

      {kind === "admin" ? (
        <WorkerApplicationsCard />
      ) : (
        <ModeSwitch user={user} side={kind} />
      )}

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
  );
}
