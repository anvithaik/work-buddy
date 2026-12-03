"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { ArrowLeft, Check, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { WORKER_LIMITS } from "@workbuddy/shared";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { PageLoader } from "@/components/auth/page-loader";
import { WorkerDetails } from "@/components/worker/worker-details";
import { api, ApiError } from "@/lib/api";
import type { Applicant, WorkerApplication } from "@/lib/worker-types";

const STATUS_STYLE = {
  pending: "bg-amber-100 text-amber-900",
  approved: "bg-emerald-100 text-emerald-900",
  rejected: "bg-red-100 text-red-900",
} as const;

// /admin/workers/[id] — one application: details, photos, Approve / Reject with reason.
export function WorkerReview({ id }: { id: string }) {
  const t = useTranslations("admin");
  const tCommon = useTranslations("common");
  const format = useFormatter();
  const [app, setApp] = useState<WorkerApplication | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState(false);

  const [reloadKey, setReloadKey] = useState(0); // "Try again" bumps this → loads again

  useEffect(() => {
    let cancelled = false;
    api
      .get<WorkerApplication>(`/admin/workers/${id}`)
      .then(({ data }) => !cancelled && setApp(data))
      .catch((err: unknown) => {
        console.error("[admin] Could not load application:", err);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [id, reloadKey]);

  async function decide(action: "approve" | "reject") {
    if (
      action === "reject" &&
      reason.trim().length < WORKER_LIMITS.rejectReasonMin
    ) {
      setReasonError(true);
      return;
    }
    setBusy(action);
    try {
      const { data } = await api.patch<WorkerApplication>(
        `/admin/workers/${id}/${action}`,
        action === "reject" ? { reason: reason.trim() } : undefined,
      );
      setApp(data);
      setRejecting(false);
      toast.success(action === "approve" ? t("approved") : t("rejected"));
    } catch (err) {
      console.error(`[admin] ${action} failed:`, err);
      toast.error(
        err instanceof ApiError
          ? (err.errors?.join("\n") ?? err.message)
          : String(err),
      );
    } finally {
      setBusy(null);
    }
  }

  const back = (
    <Button asChild variant="ghost" className="self-start">
      <Link href="/admin/workers">
        <ArrowLeft />
        {t("back")}
      </Link>
    </Button>
  );

  if (failed) {
    return (
      <Shell>
        {back}
        <Alert variant="destructive">
          <AlertDescription>
            {t("loadError")}
            <Button
              variant="outline"
              size="sm"
              className="mt-2"
              onClick={() => {
                setFailed(false);
                setReloadKey((n) => n + 1);
              }}
            >
              {tCommon("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      </Shell>
    );
  }
  if (!app) return <PageLoader />;

  const applicant = app.userId as Applicant;
  const reviewer =
    typeof app.reviewedBy === "object" ? app.reviewedBy.name : null;
  const date = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: "medium" });

  return (
    <Shell>
      {back}

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <CardTitle className="text-xl">{applicant.name}</CardTitle>
            <span className="text-sm text-muted-foreground">
              {applicant.email}
            </span>
            <span className="text-xs text-muted-foreground">
              {t("memberSince", { date: date(applicant.createdAt) })}
            </span>
          </div>
          <Badge className={STATUS_STYLE[app.verificationStatus]}>
            {t(`statusBadge.${app.verificationStatus}`)}
          </Badge>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          {app.verificationStatus === "rejected" && app.rejectionReason && (
            <Alert variant="destructive">
              <AlertDescription>{app.rejectionReason}</AlertDescription>
            </Alert>
          )}
          {app.reviewedAt && reviewer && (
            <p className="text-sm text-muted-foreground">
              {t("reviewedBy", { name: reviewer, date: date(app.reviewedAt) })}
            </p>
          )}
          <WorkerDetails application={app} />
        </CardContent>
      </Card>

      {/* Decision — only while the application is pending */}
      {app.verificationStatus === "pending" && (
        <Card>
          <CardContent className="flex flex-col gap-4">
            {rejecting && (
              <Field data-invalid={reasonError}>
                <FieldLabel htmlFor="reason">{t("rejectReason")}</FieldLabel>
                <Textarea
                  id="reason"
                  rows={3}
                  value={reason}
                  maxLength={WORKER_LIMITS.rejectReasonMax}
                  aria-invalid={reasonError}
                  onChange={(e) => {
                    setReason(e.target.value);
                    setReasonError(false);
                  }}
                />
                <FieldDescription>{t("rejectHint")}</FieldDescription>
                {reasonError && (
                  <FieldError>
                    {t("reasonMin", { min: WORKER_LIMITS.rejectReasonMin })}
                  </FieldError>
                )}
              </Field>
            )}
            <div className="flex flex-col gap-3 sm:flex-row">
              {!rejecting ? (
                <>
                  <Button
                    className="bg-emerald-600 text-white hover:bg-emerald-700"
                    disabled={busy !== null}
                    onClick={() => void decide("approve")}
                  >
                    {busy === "approve" ? (
                      <Loader2 className="animate-spin" />
                    ) : (
                      <Check />
                    )}
                    {t("approve")}
                  </Button>
                  <Button
                    variant="destructive"
                    disabled={busy !== null}
                    onClick={() => setRejecting(true)}
                  >
                    <X />
                    {t("reject")}
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="destructive"
                    disabled={busy !== null}
                    onClick={() => void decide("reject")}
                  >
                    {busy === "reject" ? (
                      <Loader2 className="animate-spin" />
                    ) : (
                      <X />
                    )}
                    {t("rejectConfirm")}
                  </Button>
                  <Button
                    variant="ghost"
                    disabled={busy !== null}
                    onClick={() => setRejecting(false)}
                  >
                    {tCommon("cancel")}
                  </Button>
                </>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      {children}
    </div>
  );
}
