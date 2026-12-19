"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { BarChart3, Loader2 } from "lucide-react";
import { REQUEST_STATUSES } from "@workbuddy/shared";
import { CategoryIcon } from "@/components/category-icon";
import { RequestStatusBadge } from "@/components/requests/request-bits";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/lib/api";
import type { AdminStats } from "@/lib/review-types";
import { cn } from "@/lib/utils";
import { DailyBarChart, HorizontalBarChart } from "./admin-charts";

// Admin dashboard: the main numbers + graphs at a glance (GET /admin/stats).
export function AdminStatsCard() {
  const t = useTranslations("adminStats");
  const locale = useLocale();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api
      .get<AdminStats>("/admin/stats")
      .then(({ data }) => setStats(data))
      .catch((err: unknown) => {
        console.error("[admin] Could not load stats:", err);
        setFailed(true);
      });
  }, []);

  const boxes = stats && [
    { label: t("users"), value: stats.users },
    { label: t("approvedWorkers"), value: stats.approvedWorkers },
    {
      label: t("pendingWorkers"),
      value: stats.pendingWorkers,
      alert: stats.pendingWorkers > 0,
    },
    {
      label: t("openReports"),
      value: stats.openReports,
      alert: stats.openReports > 0,
    },
    { label: t("suspended"), value: stats.suspended },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BarChart3 className="text-brand-indigo" />
          {t("title")}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {failed ? (
          <p className="text-sm text-destructive">{t("loadError")}</p>
        ) : !stats || !boxes ? (
          <Loader2 className="size-5 animate-spin text-brand-indigo" />
        ) : (
          <>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {boxes.map((b) => (
                <div
                  key={b.label}
                  className={cn(
                    "flex flex-col gap-1 rounded-lg border p-3",
                    b.alert && "border-amber-400 bg-amber-50",
                  )}
                >
                  <dt className="text-xs text-muted-foreground">{b.label}</dt>
                  <dd className="text-2xl font-semibold text-brand-ink">
                    {b.value}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="grid gap-4 lg:grid-cols-2">
              <DailyBarChart
                title={t("requestsPerDay")}
                points={stats.daily.map((d) => ({ date: d.date, value: d.requests }))}
                tooltip={(count) => t("requestsTooltip", { count })}
              />
              <DailyBarChart
                title={t("usersPerDay")}
                points={stats.daily.map((d) => ({ date: d.date, value: d.users }))}
                tooltip={(count) => t("usersTooltip", { count })}
              />
              <HorizontalBarChart
                title={t("requestsByStatus")}
                rows={REQUEST_STATUSES.map((s) => ({
                  key: s,
                  label: <RequestStatusBadge status={s} />,
                  value: stats.requests[s],
                }))}
              />
              <HorizontalBarChart
                title={t("workersByCategory")}
                empty={t("noWorkersYet")}
                rows={stats.workersByCategory.map((c) => ({
                  key: c.categoryId,
                  label: (
                    <span className="flex items-center gap-1.5">
                      <CategoryIcon name={c.icon} className="size-4 shrink-0 text-brand-indigo" />
                      <span className="truncate">{locale === "ml" ? c.name.ml : c.name.en}</span>
                    </span>
                  ),
                  value: c.n,
                }))}
              />
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
