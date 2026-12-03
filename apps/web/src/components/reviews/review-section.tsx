"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Loader2, Star } from "lucide-react";
import { toast } from "sonner";
import { REVIEW_LIMITS } from "@workbuddy/shared";
import { ReportButton } from "@/components/reports/report-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiError } from "@/lib/api";
import type { ServiceRequest } from "@/lib/request-types";
import type { Review } from "@/lib/review-types";
import { formatMoment } from "@/lib/schedule-format";
import { Stars, StarInput } from "./stars";

// Request page, once the job is COMPLETED:
// - customer, no review yet → the review form (stars required, comment optional)
// - a review exists → it is shown (it can't be changed — your decision)
// - worker → sees the review and may report it
export function ReviewSection({ request }: { request: ServiceRequest }) {
  const t = useTranslations("reviews");
  const locale = useLocale();
  const [review, setReview] = useState<Review | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const completed = request.status === "completed";

  useEffect(() => {
    if (!completed) return;
    let cancelled = false;
    api
      .get<Review | null>(`/requests/${request._id}/review`)
      // An empty answer (no review yet) arrives as "" → treat it as null.
      .then(({ data }) => !cancelled && setReview(data || null))
      .catch((err: unknown) => {
        console.error("[review] Could not load:", err);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [request._id, completed]);

  if (!completed) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Star className="text-amber-500" />
          {t("title")}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {failed ? (
          <p className="text-sm text-destructive">{t("loadError")}</p>
        ) : review === undefined ? (
          <Loader2 className="size-5 animate-spin text-brand-indigo" />
        ) : review ? (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <Stars rating={review.rating} />
              <span className="text-xs text-muted-foreground">
                {formatMoment(review.createdAt, locale)}
              </span>
            </div>
            {review.comment && (
              <p className="text-sm whitespace-pre-line">{review.comment}</p>
            )}
            {review.hidden ? (
              <p className="text-xs text-muted-foreground">{t("hiddenNote")}</p>
            ) : (
              request.actor === "worker" && (
                <ReportButton
                  target={{ targetType: "review", reviewId: review._id }}
                  label={t("reportReview")}
                />
              )
            )}
          </>
        ) : request.actor === "customer" ? (
          <ReviewForm requestId={request._id} onSaved={setReview} />
        ) : (
          <p className="text-sm text-muted-foreground">{t("notYet")}</p>
        )}
      </CardContent>
    </Card>
  );
}

function ReviewForm({
  requestId,
  onSaved,
}: {
  requestId: string;
  onSaved: (review: Review) => void;
}) {
  const t = useTranslations("reviews");
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (rating === 0) return;
    setBusy(true);
    try {
      const { data } = await api.post<Review>(`/requests/${requestId}/review`, {
        rating,
        comment: comment.trim() || undefined,
      });
      toast.success(t("thanks"));
      onSaved(data);
    } catch (err) {
      console.error("[review] Could not send:", err);
      toast.error(
        err instanceof ApiError
          ? (err.errors?.join("\n") ?? err.message)
          : t("error"),
      );
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm">{t("ask")}</p>
      <StarInput value={rating} onChange={setRating} disabled={busy} />
      <Textarea
        rows={3}
        value={comment}
        maxLength={REVIEW_LIMITS.commentMax}
        placeholder={t("commentPlaceholder")}
        aria-label={t("comment")}
        onChange={(e) => setComment(e.target.value)}
      />
      <p className="text-xs text-muted-foreground">{t("finalNote")}</p>
      <Button
        className="self-start bg-brand-indigo text-white shadow-sm shadow-brand-indigo/25 hover:bg-brand-indigo/90"
        disabled={rating === 0 || busy}
        onClick={() => void submit()}
      >
        {busy ? t("sending") : t("send")}
      </Button>
    </div>
  );
}
