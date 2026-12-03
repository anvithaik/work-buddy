"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { BarChart3, Loader2 } from "lucide-react";
import { REQUEST_STATUSES } from "@workbuddy/shared";
import { RequestStatusBadge } from "@/components/requests/request-bits";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/lib/api";
import type { AdminStats } from "@/lib/review-types";
import { cn } from "@/lib/utils";

// Admin dashboard: the main numbers at a glance (GET /admin/stats).
export function AdminStatsCard() {
  const t = useTranslations("adminStats");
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
          <BarChart3 className="text-brand-cyan-dark" />
          {t("title")}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {failed ? (
          <p className="text-sm text-destructive">{t("loadError")}</p>
        ) : !stats || !boxes ? (
          <Loader2 className="size-5 animate-spin text-brand-cyan-dark" />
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
                  <dd className="text-2xl font-semibold text-brand-navy">
                    {b.value}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium">{t("requestsByStatus")}</p>
              <ul className="flex flex-wrap gap-2">
                {REQUEST_STATUSES.map((s) => (
                  <li
                    key={s}
                    className="flex items-center gap-2 rounded-full border py-1 pr-3 pl-1"
                  >
                    <RequestStatusBadge status={s} />
                    <span className="text-sm font-semibold">
                      {stats.requests[s]}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
