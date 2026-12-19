"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { ChevronRight } from "lucide-react";
import type { VerificationStatus } from "@workbuddy/shared";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageLoader } from "@/components/auth/page-loader";
import {
  categoryLabel,
  districtName,
} from "@/components/worker/worker-details";
import { api } from "@/lib/api";
import { thumbnail } from "@/lib/upload";
import type { Applicant, WorkerApplication } from "@/lib/worker-types";

const STATUSES: VerificationStatus[] = ["pending", "approved", "rejected"];

// /admin/workers — applications in tabs: Pending (oldest first) · Approved · Rejected.
export function WorkerApplications() {
  const t = useTranslations("admin");
  const tCommon = useTranslations("common");
  const format = useFormatter();
  const locale = useLocale();
  const [status, setStatus] = useState<VerificationStatus>("pending");
  const [items, setItems] = useState<WorkerApplication[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api
      .get<WorkerApplication[]>("/admin/workers", { params: { status } })
      .then(({ data }) => !cancelled && setItems(data))
      .catch((err: unknown) => {
        console.error("[admin] Could not load worker applications:", err);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [status, reload]);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-10">
      <h1 className="text-2xl font-semibold">{t("listTitle")}</h1>

      <Tabs
        value={status}
        onValueChange={(v) => {
          // show the loader while the new tab loads
          setItems(null);
          setFailed(false);
          setStatus(v as VerificationStatus);
        }}
      >
        <TabsList>
          {STATUSES.map((s) => (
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
                setReload((n) => n + 1);
              }}
            >
              {tCommon("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : !items ? (
        <PageLoader />
      ) : items.length === 0 ? (
        <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
          {t("empty")}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((app) => {
            const applicant = app.userId as Applicant;
            return (
              <li key={app._id}>
                <Link
                  href={`/admin/workers/${app._id}`}
                  className="flex items-center gap-4 rounded-xl border bg-card p-4 shadow-xs transition-all hover:-translate-y-0.5 hover:border-brand-indigo/40 hover:shadow-md"
                >
                  <div className="relative size-14 shrink-0 overflow-hidden rounded-full border">
                    <Image
                      src={thumbnail(app.profilePhoto.url, 120)}
                      alt=""
                      fill
                      sizes="56px"
                      className="object-cover"
                    />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="font-medium">{applicant.name}</span>
                    <span className="truncate text-sm text-muted-foreground">
                      {districtName(app.district, locale)} ·{" "}
                      {format.dateTime(new Date(app.submittedAt), {
                        dateStyle: "medium",
                      })}
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {app.categories.map((c) => (
                        <Badge key={c._id} variant="outline">
                          {categoryLabel(c, locale, app.otherService)}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <span className="hidden items-center gap-1 text-sm text-brand-indigo sm:flex">
                    {t("review")}
                    <ChevronRight className="size-4" />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
