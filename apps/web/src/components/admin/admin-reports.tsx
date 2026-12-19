"use client";

import { useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  ADMIN_LIMITS,
  REPORT_ACTIONS,
  type ReportAction,
  type ReportStatus,
} from "@workbuddy/shared";
import { Stars } from "@/components/reviews/stars";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiError } from "@/lib/api";
import type { AdminReport } from "@/lib/review-types";
import { formatMoment } from "@/lib/schedule-format";
import { ListState, Pager, useAdminList } from "./admin-bits";

// /admin/reports — complaints. Open (oldest first) · Resolved.
export function AdminReports() {
  const t = useTranslations("adminReports");
  const [status, setStatus] = useState<ReportStatus>("open");
  const list = useAdminList<AdminReport>("/admin/reports", { status });
  const { data } = list;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-10">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <Tabs value={status} onValueChange={(v) => setStatus(v as ReportStatus)}>
        <TabsList>
          <TabsTrigger value="open">{t("tabs.open")}</TabsTrigger>
          <TabsTrigger value="resolved">{t("tabs.resolved")}</TabsTrigger>
        </TabsList>
      </Tabs>

      <ListState
        failed={list.failed}
        loading={!data && !list.failed}
        empty={!!data && data.items.length === 0}
        onRetry={list.retry}
      />

      {data && data.items.length > 0 && (
        <>
          <ul className="flex flex-col gap-4">
            {data.items.map((r) => (
              <ReportCard key={r._id} report={r} onResolved={list.reload} />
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

function ReportCard({
  report,
  onResolved,
}: {
  report: AdminReport;
  onResolved: () => void;
}) {
  const t = useTranslations("adminReports");
  const tReasons = useTranslations("reports.reasons");
  const locale = useLocale();
  const reported = report.reportedUserId;
  const review = report.reviewId;

  return (
    <li className="flex flex-col gap-3 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline">{t(`target.${report.targetType}`)}</Badge>
        <Badge variant="secondary">{tReasons(report.reason)}</Badge>
        <span className="text-xs text-muted-foreground">
          {formatMoment(report.createdAt, locale)}
        </span>
      </div>

      <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[9rem_1fr]">
        <dt className="text-muted-foreground">{t("about")}</dt>
        <dd className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{reported?.name ?? "—"}</span>
          <span className="break-all text-muted-foreground">
            {reported?.email}
          </span>
          {reported?.status === "suspended" && (
            <Badge variant="destructive">{t("alreadySuspended")}</Badge>
          )}
          {report.workerId && (
            <Link
              href={`/workers/${report.workerId}`}
              className="text-brand-indigo underline"
            >
              {t("viewProfile")}
            </Link>
          )}
        </dd>
        <dt className="text-muted-foreground">{t("from")}</dt>
        <dd>
          {report.reporterId?.name ?? "—"}{" "}
          <span className="break-all text-muted-foreground">
            {report.reporterId?.email}
          </span>
        </dd>
        <dt className="text-muted-foreground">{t("details")}</dt>
        <dd className="whitespace-pre-line">{report.details}</dd>
      </dl>

      {review && (
        <div className="flex flex-col gap-1 rounded-lg bg-muted/50 p-3 text-sm">
          <span className="flex items-center gap-2 font-medium">
            {t("reportedReview")} <Stars rating={review.rating} />
            {review.hidden && (
              <Badge variant="secondary">{t("reviewHidden")}</Badge>
            )}
          </span>
          {review.comment && (
            <p className="whitespace-pre-line">{review.comment}</p>
          )}
        </div>
      )}

      {report.status === "open" ? (
        <ResolveForm report={report} onResolved={onResolved} />
      ) : (
        report.resolution && (
          <div className="flex flex-col gap-1 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm">
            <span className="font-medium">
              {t(`actions.${report.resolution.action}`)}
            </span>
            <span className="whitespace-pre-line">
              {report.resolution.note}
            </span>
            <span className="text-xs text-muted-foreground">
              {report.resolution.by?.name} ·{" "}
              {formatMoment(report.resolution.at, locale)}
            </span>
          </div>
        )
      )}
    </li>
  );
}

// Choose what to do + a note (always required), then close the report.
function ResolveForm({
  report,
  onResolved,
}: {
  report: AdminReport;
  onResolved: () => void;
}) {
  const t = useTranslations("adminReports");
  const [action, setAction] = useState<ReportAction | "">("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  // Hiding works only for a review that is still visible; suspending only for an active account.
  const allowed = REPORT_ACTIONS.filter((a) => {
    if (a === "hide_review")
      return report.targetType === "review" && !report.reviewId?.hidden;
    if (a === "suspend_user") return report.reportedUserId?.status === "active";
    return true;
  });
  const noteOk = note.trim().length >= ADMIN_LIMITS.noteMin;

  async function submit() {
    if (!action || !noteOk) return;
    setBusy(true);
    try {
      await api.patch(`/admin/reports/${report._id}/resolve`, {
        action,
        note: note.trim(),
      });
      toast.success(t("resolvedToast"));
      onResolved();
    } catch (err) {
      console.error("[admin] Resolve failed:", err);
      toast.error(
        err instanceof ApiError
          ? (err.errors?.join("\n") ?? err.message)
          : String(err),
      );
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border p-3">
      <p className="text-sm font-medium">{t("decide")}</p>
      <RadioGroup
        value={action}
        onValueChange={(v) => setAction(v as ReportAction)}
        className="flex flex-col gap-2"
      >
        {allowed.map((a) => (
          <div key={a} className="flex items-center gap-2">
            <RadioGroupItem value={a} id={`${report._id}-${a}`} />
            <Label htmlFor={`${report._id}-${a}`} className="font-normal">
              {t(`actions.${a}`)}
            </Label>
          </div>
        ))}
      </RadioGroup>
      {action === "suspend_user" && (
        <p className="text-xs text-amber-700">{t("suspendWarning")}</p>
      )}
      <Textarea
        rows={2}
        value={note}
        maxLength={ADMIN_LIMITS.noteMax}
        placeholder={t("notePlaceholder")}
        aria-label={t("note")}
        onChange={(e) => setNote(e.target.value)}
      />
      <Button
        className="self-start bg-brand-indigo text-white shadow-sm shadow-brand-indigo/25 hover:bg-brand-indigo/90"
        disabled={!action || !noteOk || busy}
        onClick={() => void submit()}
      >
        {busy ? t("working") : t("resolve")}
      </Button>
    </div>
  );
}
