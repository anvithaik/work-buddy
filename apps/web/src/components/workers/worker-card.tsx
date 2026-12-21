"use client";

import Image from "next/image";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { BriefcaseBusiness, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  categoryLabel,
  districtName,
} from "@/components/worker/worker-details";
import { thumbnail } from "@/lib/upload";
import type { WorkerCardData } from "@/lib/worker-types";
import { CallButton } from "./call-button";
import {
  AvailabilityBadge,
  FavoriteButton,
  OwnProfileBadge,
  RatingStars,
} from "./worker-bits";

// One worker in a grid (Find Workers, Favorites, Home). The whole card opens the profile.
export function WorkerCard({ worker }: { worker: WorkerCardData }) {
  const t = useTranslations("workers");
  const locale = useLocale();

  // The 📞 and ♥ buttons sit NEXT TO the link, not inside it (a button inside a link is invalid HTML).
  return (
    <div className="relative h-full">
      <Link
        href={`/workers/${worker._id}`}
        className="group flex h-full flex-col gap-4 rounded-xl border bg-card p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-brand-indigo/40 hover:shadow-md"
      >
        <div className="flex items-center gap-3 pr-20">
          <div className="relative size-16 shrink-0 overflow-hidden rounded-full border-2 border-brand-coral/50">
            <Image
              src={thumbnail(worker.profilePhoto.url, 160)}
              alt=""
              fill
              sizes="64px"
              className="object-cover"
            />
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <span className="flex min-w-0 items-center gap-2">
              <span className="truncate font-semibold group-hover:text-brand-indigo">
                {worker.name}
              </span>
              <OwnProfileBadge workerId={worker._id} />
            </span>
            <RatingStars avg={worker.ratingAvg} count={worker.ratingCount} />
            <AvailabilityBadge status={worker.availabilityStatus} />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {worker.categories.map((c) => (
            <Badge key={c._id} className="bg-brand-indigo/10 text-brand-indigo">
              {categoryLabel(c, locale, worker.otherService)}
            </Badge>
          ))}
        </div>

        <div className="mt-auto flex flex-col gap-1.5 text-sm text-muted-foreground">
          <span className="flex items-center gap-2">
            <MapPin className="size-4" />
            {districtName(worker.district, locale)} · {worker.pincode}
          </span>
          <span className="flex items-center gap-2">
            <BriefcaseBusiness className="size-4" />
            {t("experience", { count: worker.experienceYears })}
          </span>
        </div>
      </Link>
      <div className="absolute top-3 right-3 flex gap-1.5">
        <CallButton workerId={worker._id} icon />
        <FavoriteButton workerId={worker._id} />
      </div>
    </div>
  );
}
