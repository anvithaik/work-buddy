"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Heart, Search } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PageLoader } from "@/components/auth/page-loader";
import { api } from "@/lib/api";
import type { WorkerCardData } from "@/lib/worker-types";
import { useFavorites } from "@/providers/favorites-provider";
import { WorkerCard } from "./worker-card";

// /dashboard/favorites — the workers this user saved with ♥.
export function SavedWorkers() {
  const t = useTranslations("favorites");
  const tCommon = useTranslations("common");
  const { ready, isSaved } = useFavorites();
  const [items, setItems] = useState<WorkerCardData[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api
      .get<WorkerCardData[]>("/favorites")
      .then(({ data }) => !cancelled && setItems(data))
      .catch((err: unknown) => {
        console.error("[favorites] Could not load saved workers:", err);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [retry]);

  // Un-♥ on this page → the card disappears straight away.
  const visible = items && ready ? items.filter((w) => isSaved(w._id)) : items;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-10">
      <h1 className="flex items-center gap-2 text-2xl font-semibold">
        <Heart className="fill-red-500 text-red-500" />
        {t("title")}
      </h1>

      {failed ? (
        <Alert variant="destructive">
          <AlertDescription>
            {t("loadError")}
            <Button
              variant="outline"
              size="sm"
              className="mt-2"
              onClick={() => {
                setFailed(false);
                setRetry((n) => n + 1);
              }}
            >
              {tCommon("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : !visible ? (
        <PageLoader />
      ) : visible.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed p-10 text-center">
          <p className="font-medium">{t("empty")}</p>
          <p className="text-sm text-muted-foreground">{t("emptyHint")}</p>
          <Button
            asChild
            className="bg-brand-indigo text-white shadow-sm shadow-brand-indigo/25 hover:bg-brand-indigo/90"
          >
            <Link href="/workers">
              <Search />
              {t("findWorkers")}
            </Link>
          </Button>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((worker) => (
            <li key={worker._id}>
              <WorkerCard worker={worker} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
