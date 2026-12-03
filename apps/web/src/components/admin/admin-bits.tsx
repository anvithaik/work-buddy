"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PageLoader } from "@/components/auth/page-loader";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import type { AdminPage } from "@/lib/review-types";

// Load one page of an admin list. Changing `params` (filters) starts again from page 1;
// `reload()` fetches the same page again (e.g. after suspending someone).
export function useAdminList<T>(path: string, params: Record<string, unknown>) {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<AdminPage<T> | null>(null);
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const key = JSON.stringify(params);
  const [lastKey, setLastKey] = useState(key);

  // New filters → back to page 1 (adjusting state during render, as React recommends).
  if (key !== lastKey) {
    setLastKey(key);
    setPage(1);
    setData(null);
  }

  useEffect(() => {
    let cancelled = false;
    api
      .get<AdminPage<T>>(path, {
        params: { ...(JSON.parse(key) as object), page },
      })
      .then(({ data }) => {
        if (cancelled) return;
        setData(data);
        setFailed(false);
      })
      .catch((err: unknown) => {
        console.error(`[admin] Could not load ${path}:`, err);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [path, key, page, version]);

  return {
    data,
    failed,
    page,
    setPage: (p: number) => {
      setData(null);
      setPage(p);
    },
    reload: () => setVersion((n) => n + 1),
    retry: () => {
      setFailed(false);
      setVersion((n) => n + 1);
    },
  };
}

// Loading / error / empty states shared by the admin lists.
export function ListState({
  failed,
  loading,
  empty,
  onRetry,
}: {
  failed: boolean;
  loading: boolean;
  empty: boolean;
  onRetry: () => void;
}) {
  const t = useTranslations("adminCommon");
  const tCommon = useTranslations("common");
  if (failed)
    return (
      <Alert variant="destructive">
        <AlertDescription>
          {t("loadError")}
          <Button
            variant="outline"
            size="sm"
            className="mt-2"
            onClick={onRetry}
          >
            {tCommon("retry")}
          </Button>
        </AlertDescription>
      </Alert>
    );
  if (loading) return <PageLoader />;
  if (empty)
    return (
      <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
        {t("empty")}
      </p>
    );
  return null;
}

// "‹ Previous · Page 2 · Next ›" under an admin list.
export function Pager({
  page,
  hasMore,
  total,
  onPage,
}: {
  page: number;
  hasMore: boolean;
  total: number;
  onPage: (page: number) => void;
}) {
  const t = useTranslations("adminCommon");
  if (page === 1 && !hasMore) {
    return (
      <p className="text-sm text-muted-foreground">{t("total", { total })}</p>
    );
  }
  return (
    <div className="flex items-center justify-between gap-2">
      <Button
        variant="outline"
        size="sm"
        disabled={page === 1}
        onClick={() => onPage(page - 1)}
      >
        <ChevronLeft />
        {t("previous")}
      </Button>
      <span className="text-sm text-muted-foreground">
        {t("pageOf", { page, total })}
      </span>
      <Button
        variant="outline"
        size="sm"
        disabled={!hasMore}
        onClick={() => onPage(page + 1)}
      >
        {t("next")}
        <ChevronRight />
      </Button>
    </div>
  );
}
