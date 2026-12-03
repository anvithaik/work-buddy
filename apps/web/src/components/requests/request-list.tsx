"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { ChevronRight, ClipboardList, MapPin, Search } from "lucide-react";
import {
  REQUEST_TABS,
  type RequestActor,
  type RequestTab,
} from "@workbuddy/shared";
import { PageLoader } from "@/components/auth/page-loader";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { districtName } from "@/components/worker/worker-details";
import { api } from "@/lib/api";
import type { ServiceRequest } from "@/lib/request-types";
import { thumbnail } from "@/lib/upload";
import { RequestStatusBadge, ScheduleLine } from "./request-bits";

// Where each side's request pages live.
export const requestBasePath = (actor: RequestActor) =>
  actor === "customer" ? "/dashboard/requests" : "/worker/requests";

// "My requests" (customer) or "Requests" (worker): Pending / Active / History tabs.
export function RequestList({ actor }: { actor: RequestActor }) {
  const t = useTranslations("requests");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const [tab, setTab] = useState<RequestTab>("pending");
  const [items, setItems] = useState<ServiceRequest[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const path = actor === "customer" ? "/requests/mine" : "/requests/incoming";
    api
      .get<ServiceRequest[]>(path, { params: { tab } })
      .then(({ data }) => !cancelled && setItems(data))
      .catch((err: unknown) => {
        console.error("[requests] Could not load:", err);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [actor, tab, retry]);

  function changeTab(value: string) {
    setItems(null);
    setFailed(false);
    setTab(value as RequestTab);
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      <div className="flex flex-col gap-1">
        <h1 className="flex items-center gap-2 text-2xl font-semibold">
          <ClipboardList className="text-brand-indigo" />
          {actor === "customer" ? t("myTitle") : t("incomingTitle")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {actor === "customer" ? t("myHint") : t("incomingHint")}
        </p>
      </div>

      <Tabs value={tab} onValueChange={changeTab}>
        <TabsList>
          {REQUEST_TABS.map((s) => (
            <TabsTrigger key={s} value={s}>
              {t(`tabs.${s}`)}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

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
      ) : !items ? (
        <PageLoader />
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed p-10 text-center">
          <p className="font-medium">{t(`empty.${tab}`)}</p>
          {actor === "customer" && (
            <Button
              asChild
              className="bg-brand-indigo text-white shadow-sm shadow-brand-indigo/25 hover:bg-brand-indigo/90"
            >
              <Link href="/workers">
                <Search />
                {t("findWorkers")}
              </Link>
            </Button>
          )}
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((r) => {
            // Customer sees the worker; worker sees the customer.
            const other = actor === "customer" ? r.worker : r.customer;
            return (
              <li key={r._id}>
                <Link
                  href={`${requestBasePath(actor)}/${r._id}`}
                  className="flex items-center gap-4 rounded-xl border bg-card p-4 shadow-xs transition-all hover:-translate-y-0.5 hover:border-brand-indigo/40 hover:shadow-md"
                >
                  {actor === "customer" && r.worker.profilePhoto ? (
                    <Image
                      src={thumbnail(r.worker.profilePhoto.url, 96)}
                      alt={r.worker.name}
                      width={48}
                      height={48}
                      className="size-12 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-indigo/10 text-lg font-semibold text-brand-indigo">
                      {other.name.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{other.name}</span>
                      <RequestStatusBadge status={r.status} />
                    </div>
                    {r.category && (
                      <span className="text-sm">
                        {locale === "ml"
                          ? r.category.name.ml
                          : r.category.name.en}
                      </span>
                    )}
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                      <ScheduleLine schedule={r.schedule} />
                      <span className="flex items-center gap-1.5">
                        <MapPin className="size-4" />
                        {districtName(r.district, locale)} · {r.pincode}
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="shrink-0 text-muted-foreground" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
