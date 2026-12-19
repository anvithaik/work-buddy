"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { CalendarPlus, CircleAlert, CircleOff } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChatButton } from "@/components/chat/chat-bits";
import { CallButton } from "@/components/workers/call-button";
import { api } from "@/lib/api";
import type { Slot } from "@/lib/request-types";
import { formatDate, formatTimeRange } from "@/lib/schedule-format";
import type { PublicWorker } from "@/lib/worker-types";
import { useAuth } from "@/providers/auth-provider";
import { useFavorites } from "@/providers/favorites-provider";

// Group slots by date: [["2026-12-10", [slot, slot]], …]
export function groupByDate(slots: Slot[]): [string, Slot[]][] {
  const groups = new Map<string, Slot[]>();
  for (const slot of slots)
    groups.set(slot.date, [...(groups.get(slot.date) ?? []), slot]);
  return [...groups.entries()];
}

// Worker profile: free time slots + "Request service", "Chat" and "Call" buttons.
// Chat works even when the worker is Offline (they read it later).
// Offline worker → no requests (your decision). Busy → allowed, with a warning.
// Hidden on your own profile; admins see the slots but no button.
export function WorkerBooking({ worker }: { worker: PublicWorker }) {
  const t = useTranslations("booking");
  const locale = useLocale();
  const { user } = useAuth();
  const { isOwn } = useFavorites();
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .get<Slot[]>(`/workers/${worker._id}/slots`)
      .then(({ data }) => !cancelled && setSlots(data))
      .catch((err: unknown) => {
        console.error("[booking] Could not load slots:", err);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [worker._id]);

  if (isOwn(worker._id)) return null;
  const offline = worker.availabilityStatus === "offline";
  const canRequest = !user?.roles.includes("admin");

  return (
    <Card className="border-brand-coral/60">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CalendarPlus className="text-brand-indigo" />
          {t("title")}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {offline && (
          <Alert>
            <CircleOff />
            <AlertDescription>{t("offlineNote")}</AlertDescription>
          </Alert>
        )}
        {worker.availabilityStatus === "busy" && (
          <Alert>
            <CircleAlert className="text-amber-600" />
            <AlertDescription>{t("busyWarning")}</AlertDescription>
          </Alert>
        )}

        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium">{t("freeSlots")}</p>
          {failed ? (
            <p className="text-sm text-destructive">{t("slotsError")}</p>
          ) : !slots ? (
            <div className="h-8 w-48 animate-pulse rounded bg-muted" />
          ) : slots.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noSlots")}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {groupByDate(slots).map(([date, daySlots]) => (
                <li
                  key={date}
                  className="flex flex-wrap items-center gap-2 text-sm"
                >
                  <span className="w-36 shrink-0 font-medium">
                    {formatDate(date, locale)}
                  </span>
                  {daySlots.map((s) => (
                    <span
                      key={s._id}
                      className="rounded-full border border-brand-coral/50 bg-brand-coral/10 px-2.5 py-0.5"
                    >
                      {formatTimeRange(s.startTime, s.endTime, locale)}
                    </span>
                  ))}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {canRequest &&
            (offline ? (
              <Button disabled className="self-start">
                {t("requestButton")}
              </Button>
            ) : (
              <Button
                asChild
                className="self-start bg-brand-indigo text-white shadow-sm shadow-brand-indigo/25 hover:bg-brand-indigo/90"
              >
                <Link href={`/workers/${worker._id}/request`}>
                  <CalendarPlus />
                  {t("requestButton")}
                </Link>
              </Button>
            ))}
          <ChatButton workerId={worker._id} />
          <CallButton workerId={worker._id} showReason />
        </div>
      </CardContent>
    </Card>
  );
}
