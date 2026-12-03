"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowRight } from "lucide-react";
import { REQUEST_STATUSES, type RequestStatus } from "@workbuddy/shared";
import { CategoryIcon } from "@/components/category-icon";
import {
  RequestStatusBadge,
  ScheduleLine,
} from "@/components/requests/request-bits";
import { districtName } from "@/components/worker/worker-details";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { AdminRequest } from "@/lib/review-types";
import { formatMoment } from "@/lib/schedule-format";
import { ListState, Pager, useAdminList } from "./admin-bits";

type StatusFilter = RequestStatus | "all";

// /admin/requests — every service request, newest first. View only (your approval):
// the admin cannot change requests here.
export function AdminRequests() {
  const t = useTranslations("adminRequests");
  const tStatus = useTranslations("requests.status");
  const locale = useLocale();
  const [status, setStatus] = useState<StatusFilter>("all");
  const list = useAdminList<AdminRequest>("/admin/requests", {
    status: status === "all" ? undefined : status,
  });
  const { data } = list;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{t("title")}</h1>
        <Select
          value={status}
          onValueChange={(v) => setStatus(v as StatusFilter)}
        >
          <SelectTrigger className="w-48" aria-label={t("filter")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("all")}</SelectItem>
            {REQUEST_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {tStatus(s)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <p className="text-sm text-muted-foreground">{t("viewOnly")}</p>

      <ListState
        failed={list.failed}
        loading={!data && !list.failed}
        empty={!!data && data.items.length === 0}
        onRetry={list.retry}
      />

      {data && data.items.length > 0 && (
        <>
          <ul className="flex flex-col gap-3">
            {data.items.map((r) => (
              <li
                key={r._id}
                className="flex flex-col gap-2 rounded-xl border bg-card p-4"
              >
                <div className="flex flex-wrap items-center gap-2">
                  {r.categoryId && (
                    <span className="flex items-center gap-1.5 font-medium">
                      <CategoryIcon
                        name={r.categoryId.icon}
                        className="size-4 text-brand-cyan-dark"
                      />
                      {locale === "ml"
                        ? r.categoryId.name.ml
                        : r.categoryId.name.en}
                    </span>
                  )}
                  <RequestStatusBadge status={r.status} />
                  <span className="text-xs text-muted-foreground">
                    {t("created", { date: formatMoment(r.createdAt, locale) })}
                  </span>
                </div>
                <p className="flex flex-wrap items-center gap-1.5 text-sm">
                  <span>{r.customerId?.name ?? "—"}</span>
                  <ArrowRight className="size-3.5 text-muted-foreground" />
                  <span>{r.workerUserId?.name ?? "—"}</span>
                  <span className="text-muted-foreground">
                    · {districtName(r.district, locale)}
                  </span>
                </p>
                <ScheduleLine
                  schedule={r.schedule}
                  className="text-sm text-muted-foreground"
                />
              </li>
            ))}
          </ul>
          <Pager
            page={list.page}
            hasMore={data.hasMore}
            total={data.total}
            onPage={list.setPage}
          />
        </>
      )}
    </div>
  );
}
