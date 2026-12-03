"use client";

import { useLocale, useTranslations } from "next-intl";
import { CalendarClock } from "lucide-react";
import type { RequestStatus } from "@workbuddy/shared";
import { cn } from "@/lib/utils";
import { formatSchedule } from "@/lib/schedule-format";
import type { Schedule } from "@/lib/request-types";

const STATUS_STYLE: Record<RequestStatus, string> = {
  pending:
    "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100",
  accepted: "bg-sky-100 text-sky-900 dark:bg-sky-900/40 dark:text-sky-100",
  in_progress:
    "bg-indigo-100 text-indigo-900 dark:bg-indigo-900/40 dark:text-indigo-100",
  completed:
    "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100",
  rejected: "bg-red-100 text-red-900 dark:bg-red-900/40 dark:text-red-100",
  cancelled:
    "bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100",
  expired: "bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100",
};

// Coloured pill: Pending / Accepted / In progress / Completed / …
export function RequestStatusBadge({ status }: { status: RequestStatus }) {
  const t = useTranslations("requests.status");
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
        STATUS_STYLE[status],
      )}
    >
      {t(status)}
    </span>
  );
}

// 📅 Thu, 10 Dec 2026 · 9:00 am – 12:00 pm
export function ScheduleLine({
  schedule,
  className,
}: {
  schedule: Schedule;
  className?: string;
}) {
  const locale = useLocale();
  return (
    <span className={cn("flex items-center gap-1.5", className)}>
      <CalendarClock className="size-4 shrink-0" />
      {formatSchedule(schedule, locale)}
    </span>
  );
}
