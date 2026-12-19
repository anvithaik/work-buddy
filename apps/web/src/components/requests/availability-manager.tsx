"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { CalendarClock, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  addDays,
  AVAILABILITY_STATUSES,
  istToday,
  minutesOf,
  REQUEST_LIMITS,
  type AvailabilityStatus,
} from "@workbuddy/shared";
import { PageLoader } from "@/components/auth/page-loader";
import { AvailabilityBadge } from "@/components/workers/worker-bits";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, ApiError } from "@/lib/api";
import type { MyAvailability, Slot } from "@/lib/request-types";
import { formatDate, formatTimeRange } from "@/lib/schedule-format";
import { cn } from "@/lib/utils";
import { groupByDate } from "./worker-booking";

const errorText = (err: unknown) =>
  err instanceof ApiError
    ? (err.errors?.join("\n") ?? err.message)
    : String(err);

// /worker/availability — the worker sets Available / Busy / Offline and adds free time slots.
export function AvailabilityManager() {
  const t = useTranslations("availability");
  const tStatus = useTranslations("workers.availability");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const [data, setData] = useState<MyAvailability | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [savingStatus, setSavingStatus] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .get<MyAvailability>("/availability")
      .then(({ data }) => !cancelled && setData(data))
      .catch((err: unknown) => {
        console.error("[availability] Could not load:", err);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [retry]);

  if (failed) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-10">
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
      </div>
    );
  }
  if (!data) return <PageLoader />;

  async function changeStatus(status: AvailabilityStatus) {
    setSavingStatus(true);
    try {
      await api.patch("/availability/status", { status });
      setData((d) => (d ? { ...d, status } : d));
      toast.success(t("statusSaved"));
    } catch (err) {
      console.error("[availability] Status change failed:", err);
      toast.error(errorText(err));
    } finally {
      setSavingStatus(false);
    }
  }

  async function removeSlot(slot: Slot) {
    setDeleting(slot._id);
    try {
      await api.delete(`/availability/slots/${slot._id}`);
      setData((d) =>
        d ? { ...d, slots: d.slots.filter((s) => s._id !== slot._id) } : d,
      );
      toast.success(t("slotDeleted"));
    } catch (err) {
      console.error("[availability] Delete failed:", err);
      toast.error(errorText(err));
    } finally {
      setDeleting(null);
    }
  }

  const addSlot = (slot: Slot) =>
    setData((d) =>
      d
        ? {
            ...d,
            slots: [...d.slots, slot].sort((a, b) =>
              a.startAt.localeCompare(b.startAt),
            ),
          }
        : d,
    );

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      <h1 className="flex items-center gap-2 text-2xl font-semibold">
        <CalendarClock className="text-brand-indigo" />
        {t("title")}
      </h1>

      {/* Available / Busy / Offline */}
      <Card>
        <CardHeader>
          <CardTitle>{t("statusTitle")}</CardTitle>
          <CardDescription>{t("statusHint")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div
            className="flex flex-wrap gap-2"
            role="radiogroup"
            aria-label={t("statusTitle")}
          >
            {AVAILABILITY_STATUSES.map((s) => (
              <Button
                key={s}
                type="button"
                role="radio"
                aria-checked={data.status === s}
                variant="outline"
                disabled={savingStatus}
                onClick={() => data.status !== s && void changeStatus(s)}
                className={cn(
                  data.status === s && "border-brand-indigo bg-brand-indigo/10",
                )}
              >
                <AvailabilityBadge status={s} />
                <span className="sr-only">{tStatus(s)}</span>
              </Button>
            ))}
          </div>
          <p className="text-sm text-muted-foreground">
            {t(`statusMeaning.${data.status}`)}
          </p>
        </CardContent>
      </Card>

      {/* Add a slot */}
      <AddSlotForm onAdded={addSlot} />

      {/* Upcoming slots */}
      <Card>
        <CardHeader>
          <CardTitle>{t("upcoming")}</CardTitle>
        </CardHeader>
        <CardContent>
          {data.slots.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noSlots")}</p>
          ) : (
            <ul className="flex flex-col gap-4">
              {groupByDate(data.slots).map(([date, slots]) => (
                <li key={date} className="flex flex-col gap-2">
                  <span className="text-sm font-medium">
                    {formatDate(date, locale)}
                  </span>
                  <ul className="flex flex-col gap-2">
                    {slots.map((slot) => (
                      <li
                        key={slot._id}
                        className="flex flex-wrap items-center gap-3 rounded-lg border px-3 py-2 text-sm"
                      >
                        <span className="flex-1">
                          {formatTimeRange(
                            slot.startTime,
                            slot.endTime,
                            locale,
                          )}
                        </span>
                        {slot.status === "booked" ? (
                          <>
                            <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-medium text-sky-900 dark:bg-sky-900/40 dark:text-sky-100">
                              {t("booked")}
                            </span>
                            {slot.bookedRequestId && (
                              <Link
                                href={`/worker/requests/${slot.bookedRequestId}`}
                                className="text-brand-indigo underline"
                              >
                                {t("viewRequest")}
                              </Link>
                            )}
                          </>
                        ) : (
                          <>
                            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100">
                              {t("open")}
                            </span>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={t("deleteSlot")}
                              title={t("deleteSlot")}
                              disabled={deleting === slot._id}
                              onClick={() => void removeSlot(slot)}
                            >
                              <Trash2 className="text-destructive" />
                            </Button>
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// Date + start + end → POST /availability/slots. Quick checks here; the API checks again
// (past time, 30 days ahead, overlapping slots).
function AddSlotForm({ onAdded }: { onAdded: (slot: Slot) => void }) {
  const t = useTranslations("availability");
  const today = istToday();
  const [date, setDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!date || !startTime || !endTime) return setProblem(t("fillAll"));
    if (date < today || date > addDays(today, REQUEST_LIMITS.daysAhead)) {
      return setProblem(t("dateRange", { days: REQUEST_LIMITS.daysAhead }));
    }
    if (
      minutesOf(endTime) - minutesOf(startTime) <
      REQUEST_LIMITS.slotMinMinutes
    ) {
      return setProblem(t("tooShort", { min: REQUEST_LIMITS.slotMinMinutes }));
    }
    setProblem(null);
    setSaving(true);
    try {
      const { data } = await api.post<Slot>("/availability/slots", {
        date,
        startTime,
        endTime,
      });
      onAdded(data);
      setStartTime("");
      setEndTime("");
      toast.success(t("slotAdded"));
    } catch (err) {
      console.error("[availability] Add slot failed:", err);
      toast.error(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("addTitle")}</CardTitle>
        <CardDescription>
          {t("addHint", { days: REQUEST_LIMITS.daysAhead })}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} noValidate className="flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-[1fr_9rem_9rem_auto] sm:items-end">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="slot-date">{t("date")}</Label>
              <Input
                id="slot-date"
                type="date"
                min={today}
                max={addDays(today, REQUEST_LIMITS.daysAhead)}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="slot-start">{t("start")}</Label>
              <Input
                id="slot-start"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="slot-end">{t("end")}</Label>
              <Input
                id="slot-end"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
            </div>
            <Button
              type="submit"
              disabled={saving}
              className="bg-brand-indigo text-white shadow-sm shadow-brand-indigo/25 hover:bg-brand-indigo/90"
            >
              <Plus />
              {t("add")}
            </Button>
          </div>
          {problem && <p className="text-sm text-destructive">{problem}</p>}
        </form>
      </CardContent>
    </Card>
  );
}
