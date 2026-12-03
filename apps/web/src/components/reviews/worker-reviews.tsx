"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { MessageSquareQuote } from "lucide-react";
import { RatingStars } from "@/components/workers/worker-bits";
import { ReportButton } from "@/components/reports/report-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/lib/api";
import type { Review, ReviewPage } from "@/lib/review-types";
import { formatMoment } from "@/lib/schedule-format";
import { useFavorites } from "@/providers/favorites-provider";
import { Stars } from "./stars";

// Worker profile → "Reviews": average + newest reviews, 10 at a time ("Load more").
// On your OWN profile each review has a "Report" button (your decision).
export function WorkerReviews({
  workerId,
  ratingAvg,
  ratingCount,
}: {
  workerId: string;
  ratingAvg: number;
  ratingCount: number;
}) {
  const t = useTranslations("reviews");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const { isOwn } = useFavorites();
  const [items, setItems] = useState<Review[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api
      .get<ReviewPage>(`/workers/${workerId}/reviews`, { params: { page } })
      .then(({ data }) => {
        if (cancelled) return;
        setItems((list) =>
          page === 1 ? data.items : [...list, ...data.items],
        );
        setHasMore(data.hasMore);
        setFailed(false);
      })
      .catch((err: unknown) => {
        console.error("[reviews] Could not load:", err);
        if (!cancelled) setFailed(true);
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [workerId, page, retry]);

  const own = isOwn(workerId);

  return (
    <Card id="reviews">
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-3">
          <MessageSquareQuote className="text-brand-cyan-dark" />
          {t("title")}
          <RatingStars avg={ratingAvg} count={ratingCount} />
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {items.length === 0 && !loading && !failed && (
          <p className="text-sm text-muted-foreground">{t("none")}</p>
        )}
        <ul className="flex flex-col divide-y">
          {items.map((r) => (
            <li key={r._id} className="flex flex-col gap-1.5 py-3 first:pt-0">
              <div className="flex flex-wrap items-center gap-3">
                <Stars rating={r.rating} />
                <span className="text-sm font-medium">{r.name}</span>
                <span className="text-xs text-muted-foreground">
                  {formatMoment(r.createdAt, locale)}
                </span>
              </div>
              {r.comment && (
                <p className="text-sm whitespace-pre-line">{r.comment}</p>
              )}
              {own && (
                <ReportButton
                  target={{ targetType: "review", reviewId: r._id }}
                  label={t("reportReview")}
                />
              )}
            </li>
          ))}
        </ul>
        {failed && (
          <p className="text-sm text-destructive">
            {t("loadError")}{" "}
            <Button
              variant="link"
              className="h-auto p-0"
              onClick={() => {
                setLoading(true);
                setFailed(false);
                setRetry((n) => n + 1); // load the same page again
              }}
            >
              {tCommon("retry")}
            </Button>
          </p>
        )}
        {hasMore && (
          <Button
            variant="outline"
            className="self-center"
            disabled={loading}
            onClick={() => {
              setLoading(true);
              setPage((p) => p + 1);
            }}
          >
            {loading ? tCommon("loading") : t("loadMore")}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
