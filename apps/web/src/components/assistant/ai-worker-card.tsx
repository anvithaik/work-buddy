"use client";

import Image from "next/image";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import {
  BriefcaseBusiness,
  CalendarCheck,
  MapPin,
  Send,
  UserRound,
} from "lucide-react";
import { ChatButton } from "@/components/chat/chat-bits";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CallButton } from "@/components/workers/call-button";
import {
  AvailabilityBadge,
  RatingStars,
} from "@/components/workers/worker-bits";
import {
  categoryLabel,
  districtName,
} from "@/components/worker/worker-details";
import type { AiRecommendation, AiSearch } from "@/lib/ai-types";
import { formatDate, formatTimeRange } from "@/lib/schedule-format";
import { thumbnail } from "@/lib/upload";

// The request form link, pre-filled with what the assistant understood
// (service, date/time or the free slot, place, short job description).
function requestLink(rec: AiRecommendation, search?: AiSearch): string {
  const q = new URLSearchParams();
  if (search) {
    q.set("category", search.categoryId);
    q.set("date", search.date);
    if (search.time) q.set("time", search.time);
    if (search.district) q.set("district", search.district);
    if (search.pincode) q.set("pincode", search.pincode);
    if (search.notes) q.set("note", search.notes);
  }
  if (rec.freeSlot) q.set("slotId", rec.freeSlot.slotId);
  const query = q.toString();
  return `/workers/${rec.worker._id}/request${query ? `?${query}` : ""}`;
}

// One recommended worker in the chat — ALL data is real (read from the database).
export function AiWorkerCard({
  rec,
  rank,
  search,
}: {
  rec: AiRecommendation;
  rank: number;
  search?: AiSearch;
}) {
  const t = useTranslations("assistant");
  const tWorkers = useTranslations("workers");
  const locale = useLocale();
  const { worker } = rec;

  return (
    <li className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-xs">
      <div className="flex items-start gap-3">
        <div className="relative size-14 shrink-0 overflow-hidden rounded-full border-2 border-brand-coral/50">
          <Image
            src={thumbnail(worker.profilePhoto.url, 120)}
            alt=""
            fill
            sizes="56px"
            className="object-cover"
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-muted-foreground">
              #{rank}
            </span>
            <span className="truncate font-semibold">{worker.name}</span>
            <Badge variant="outline" className="ml-auto" title={t("scoreHint")}>
              {t("match", { score: rec.score })}
            </Badge>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <RatingStars avg={worker.ratingAvg} count={worker.ratingCount} />
            <AvailabilityBadge status={worker.availabilityStatus} />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {worker.categories.map((c) => (
          <Badge key={c._id} className="bg-brand-indigo/10 text-brand-indigo">
            {categoryLabel(c, locale, worker.otherService)}
          </Badge>
        ))}
        {worker.skills.map((s) => (
          <Badge key={s} variant="outline">
            {s}
          </Badge>
        ))}
      </div>

      <div className="grid gap-1.5 text-sm text-muted-foreground sm:grid-cols-2">
        <span className="flex items-center gap-2">
          <MapPin className="size-4 shrink-0" />
          {t(`distance.${rec.distance}`)} ·{" "}
          {districtName(worker.district, locale)} {worker.pincode}
        </span>
        <span className="flex items-center gap-2">
          <BriefcaseBusiness className="size-4 shrink-0" />
          {tWorkers("experience", { count: worker.experienceYears })} ·{" "}
          {t("jobs", { count: worker.completedJobs })}
        </span>
        <span className="flex items-center gap-2 sm:col-span-2">
          <CalendarCheck className="size-4 shrink-0" />
          {rec.freeSlot
            ? t("freeSlot", {
                date: formatDate(rec.freeSlot.date, locale),
                time: formatTimeRange(
                  rec.freeSlot.startTime,
                  rec.freeSlot.endTime,
                  locale,
                ),
              })
            : t("noSlot")}
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline" size="sm">
          <Link href={`/workers/${worker._id}`}>
            <UserRound />
            {t("viewProfile")}
          </Link>
        </Button>
        <ChatButton
          workerId={worker._id}
          className="h-8 self-auto px-3 text-sm"
        />
        <CallButton workerId={worker._id} className="h-8 px-3 text-sm" />
        <Button
          asChild
          size="sm"
          className="bg-brand-indigo text-white shadow-sm shadow-brand-indigo/25 hover:bg-brand-indigo/90"
        >
          <Link href={requestLink(rec, search)}>
            <Send />
            {t("contact")}
          </Link>
        </Button>
      </div>
    </li>
  );
}
