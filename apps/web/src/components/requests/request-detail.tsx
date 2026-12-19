"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowLeft,
  Ban,
  Check,
  CheckCheck,
  MapPin,
  Phone,
  PhoneOff,
  Play,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  REQUEST_LIMITS,
  type RequestAction,
  type RequestActor,
} from "@workbuddy/shared";
import { PageLoader } from "@/components/auth/page-loader";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { ChatButton } from "@/components/chat/chat-bits";
import { ReportButton } from "@/components/reports/report-button";
import { ReviewSection } from "@/components/reviews/review-section";
import { districtName } from "@/components/worker/worker-details";
import { api, ApiError } from "@/lib/api";
import type { ServiceRequest } from "@/lib/request-types";
import { formatMoment } from "@/lib/schedule-format";
import { thumbnail } from "@/lib/upload";
import { RequestStatusBadge, ScheduleLine } from "./request-bits";
import { requestBasePath } from "./request-list";

// "slot_taken" etc. are codes saved by the API for automatic changes → translated here.
function useReasonText() {
  const t = useTranslations("requests");
  return (reason?: string) =>
    reason === "slot_taken"
      ? t("slotTaken")
      : reason === "account_suspended"
        ? t("accountSuspended")
        : reason;
}

// One request, seen by its customer or its worker (the page passes which side).
export function RequestDetail({
  id,
  side,
}: {
  id: string;
  side: RequestActor;
}) {
  const t = useTranslations("requests");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const reasonText = useReasonText();
  const [request, setRequest] = useState<ServiceRequest | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api
      .get<ServiceRequest>(`/requests/${encodeURIComponent(id)}`)
      .then(({ data }) => !cancelled && setRequest(data))
      .catch((err: unknown) => {
        console.error("[request] Could not load:", err);
        if (!cancelled)
          setError(
            err instanceof ApiError && err.status === 404
              ? t("notFound")
              : t("loadError"),
          );
      });
    return () => {
      cancelled = true;
    };
  }, [id, retry, t]);

  const back = (
    <Button asChild variant="ghost" className="self-start">
      <Link href={requestBasePath(side)}>
        <ArrowLeft />
        {side === "customer" ? t("backToMine") : t("backToIncoming")}
      </Link>
    </Button>
  );

  if (error) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
        {back}
        <Alert variant="destructive">
          <AlertDescription>
            {error}
            <Button
              variant="outline"
              size="sm"
              className="mt-2"
              onClick={() => {
                setError(null);
                setRetry((n) => n + 1);
              }}
            >
              {tCommon("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }
  if (!request) return <PageLoader />;

  // The other person: the worker for a customer, the customer for a worker.
  const other =
    request.actor === "customer" ? request.worker : request.customer;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      {back}

      {/* Summary */}
      <div className="flex flex-col gap-3 rounded-2xl bg-linear-to-br from-brand-ink via-brand-ink-light to-brand-indigo p-6 text-white shadow-lg shadow-brand-indigo/20">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-semibold">
            {request.category
              ? locale === "ml"
                ? request.category.name.ml
                : request.category.name.en
              : t("title")}
          </h1>
          <RequestStatusBadge status={request.status} />
        </div>
        <ScheduleLine schedule={request.schedule} className="text-white/85" />
        {request.reason &&
          ["rejected", "cancelled"].includes(request.status) && (
            <p className="text-sm text-white/85">
              <span className="font-medium">{t("reason")}:</span>{" "}
              {reasonText(request.reason)}
            </p>
          )}
      </div>

      <RequestActions request={request} onChanged={setRequest} />

      <div className="grid gap-6 md:grid-cols-2">
        {/* The other person + phone (only after accepting) */}
        <Card>
          <CardHeader>
            <CardTitle>
              {request.actor === "customer" ? t("worker") : t("customer")}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              {request.actor === "customer" && request.worker.profilePhoto ? (
                <Image
                  src={thumbnail(request.worker.profilePhoto.url, 96)}
                  alt={request.worker.name}
                  width={48}
                  height={48}
                  className="size-12 rounded-full object-cover"
                />
              ) : (
                <span className="flex size-12 items-center justify-center rounded-full bg-brand-indigo/10 text-lg font-semibold text-brand-indigo">
                  {other.name.slice(0, 1).toUpperCase()}
                </span>
              )}
              <div className="flex flex-col">
                <span className="font-medium">{other.name}</span>
                {request.actor === "customer" && request.worker._id && (
                  <Link
                    href={`/workers/${request.worker._id}`}
                    className="text-sm text-brand-indigo underline"
                  >
                    {t("viewProfile")}
                  </Link>
                )}
              </div>
            </div>
            {other.phone ? (
              <Button asChild variant="outline" className="self-start">
                <a href={`tel:${other.phone}`}>
                  <Phone />
                  {other.phone}
                </a>
              </Button>
            ) : (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <PhoneOff className="size-4" />
                {t("phoneAfterAccept")}
              </p>
            )}
            {other._id && <ChatButton requestId={request._id} />}
            {request.actor === "worker" && other._id && (
              <ReportButton
                target={{ targetType: "customer", requestId: request._id }}
                label={t("reportCustomer")}
              />
            )}
          </CardContent>
        </Card>

        {/* Job details */}
        <Card>
          <CardHeader>
            <CardTitle>{t("details")}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <p className="whitespace-pre-line">{request.description}</p>
            <p className="flex items-start gap-2">
              <MapPin className="mt-0.5 size-4 shrink-0" />
              <span>
                {request.address}
                <br />
                {districtName(request.district, locale)} · {request.pincode}
              </span>
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Review — once the job is completed (Phase 7) */}
      <ReviewSection request={request} />

      {/* Timeline */}
      <Card>
        <CardHeader>
          <CardTitle>{t("timeline")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="flex flex-col gap-4 border-l-2 border-brand-coral/40 pl-5">
            {request.history.map((h, i) => (
              <li key={i} className="relative flex flex-col gap-0.5">
                <span className="absolute top-1.5 -left-[1.6rem] size-3 rounded-full bg-brand-coral" />
                <span className="flex flex-wrap items-center gap-2">
                  <RequestStatusBadge status={h.status} />
                  <span className="text-xs text-muted-foreground">
                    {formatMoment(h.at, locale)} · {t(`actor.${h.actor}`)}
                  </span>
                </span>
                {h.reason && (
                  <span className="text-sm">{reasonText(h.reason)}</span>
                )}
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}

const ICONS: Record<RequestAction, typeof Check> = {
  accept: Check,
  reject: X,
  start: Play,
  complete: CheckCheck,
  cancel: Ban,
};

// The buttons this side may press now (the API sends the list: `actions`).
// Reject → optional reason. Cancel → reason required.
function RequestActions({
  request,
  onChanged,
}: {
  request: ServiceRequest;
  onChanged: (r: ServiceRequest) => void;
}) {
  const t = useTranslations("requests");
  const tCommon = useTranslations("common");
  const [busy, setBusy] = useState<RequestAction | null>(null);
  const [asking, setAsking] = useState<"reject" | "cancel" | null>(null);
  const [reason, setReason] = useState("");

  if (request.actions.length === 0) return null;

  async function run(action: RequestAction, body?: { reason?: string }) {
    setBusy(action);
    try {
      const { data } = await api.patch<ServiceRequest>(
        `/requests/${request._id}/${action}`,
        body ?? {},
      );
      onChanged(data);
      setAsking(null);
      setReason("");
      toast.success(t(`done.${action}`));
    } catch (err) {
      console.error(`[request] ${action} failed:`, err);
      toast.error(
        err instanceof ApiError
          ? (err.errors?.join("\n") ?? err.message)
          : String(err),
      );
    } finally {
      setBusy(null);
    }
  }

  const reasonOk =
    asking === "reject" || reason.trim().length >= REQUEST_LIMITS.reasonMin;

  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2">
          {request.actions.map((action) => {
            const Icon = ICONS[action];
            const danger = action === "reject" || action === "cancel";
            return (
              <Button
                key={action}
                variant={danger ? "outline" : "default"}
                disabled={busy !== null}
                className={
                  danger
                    ? "text-destructive"
                    : "bg-brand-indigo text-white shadow-sm shadow-brand-indigo/25 hover:bg-brand-indigo/90"
                }
                onClick={() => {
                  if (action === "reject" || action === "cancel")
                    setAsking(action);
                  else void run(action);
                }}
              >
                <Icon />
                {busy === action ? t("working") : t(`action.${action}`)}
              </Button>
            );
          })}
        </div>

        {asking && (
          <div className="flex flex-col gap-2 rounded-lg border p-4">
            <label htmlFor="reason" className="text-sm font-medium">
              {asking === "reject" ? t("rejectReason") : t("cancelReason")}
            </label>
            <Textarea
              id="reason"
              rows={2}
              value={reason}
              maxLength={REQUEST_LIMITS.reasonMax}
              onChange={(e) => setReason(e.target.value)}
            />
            {asking === "cancel" && !reasonOk && (
              <p className="text-xs text-muted-foreground">
                {t("reasonMin", { min: REQUEST_LIMITS.reasonMin })}
              </p>
            )}
            <div className="flex gap-2">
              <Button
                variant="destructive"
                disabled={!reasonOk || busy !== null}
                onClick={() =>
                  void run(asking, { reason: reason.trim() || undefined })
                }
              >
                {busy === asking ? t("working") : t(`confirm.${asking}`)}
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setAsking(null);
                  setReason("");
                }}
              >
                {tCommon("cancel")}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
