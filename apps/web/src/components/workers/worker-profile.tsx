"use client";

import Image from "next/image";
import Link from "next/link";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import {
  ArrowLeft,
  BriefcaseBusiness,
  CalendarDays,
  MapPin,
  Phone,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  categoryLabel,
  districtName,
} from "@/components/worker/worker-details";
import { WorkerBooking } from "@/components/requests/worker-booking";
import { ReportButton } from "@/components/reports/report-button";
import { WorkerReviews } from "@/components/reviews/worker-reviews";
import { thumbnail } from "@/lib/upload";
import type { PublicWorker } from "@/lib/worker-types";
import { useAuth } from "@/providers/auth-provider";
import { useFavorites } from "@/providers/favorites-provider";
import {
  AvailabilityBadge,
  FavoriteButton,
  OwnProfileBadge,
  RatingStars,
} from "./worker-bits";

// /workers/[id] — what customers see about one approved worker.
// Call / Chat / Request buttons are in <WorkerBooking>. Logged-out visitors see a
// note that the phone number needs a login.
export function WorkerProfile({ worker }: { worker: PublicWorker }) {
  const t = useTranslations("workers");
  const tDetails = useTranslations("worker.details");
  const tReports = useTranslations("reports");
  const { isOwn } = useFavorites();
  const { status } = useAuth();
  const locale = useLocale();
  const format = useFormatter();

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-10">
      <Button asChild variant="ghost" className="self-start">
        <Link href="/workers">
          <ArrowLeft />
          {t("backToSearch")}
        </Link>
      </Button>

      {/* Header */}
      <div className="relative flex flex-col gap-5 rounded-2xl bg-linear-to-br from-brand-ink via-brand-ink-light to-brand-indigo p-6 text-white shadow-lg shadow-brand-indigo/20 sm:flex-row sm:items-center">
        <div className="relative size-28 shrink-0 overflow-hidden rounded-full border-4 border-brand-coral/60">
          <Image
            src={thumbnail(worker.profilePhoto.url, 300)}
            alt={worker.name}
            fill
            sizes="112px"
            className="object-cover"
            priority
          />
        </div>
        <div className="flex flex-1 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold">{worker.name}</h1>
            <OwnProfileBadge workerId={worker._id} onDark />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {worker.categories.map((c) => (
              <Badge key={c._id} className="bg-brand-coral text-brand-ink">
                {categoryLabel(c, locale, worker.otherService)}
              </Badge>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-white/80 [&_.text-muted-foreground]:text-white/70">
            <RatingStars avg={worker.ratingAvg} count={worker.ratingCount} />
            <AvailabilityBadge status={worker.availabilityStatus} />
            <span className="flex items-center gap-1.5">
              <MapPin className="size-4" />
              {districtName(worker.district, locale)} · {worker.pincode}
            </span>
          </div>
        </div>
        <FavoriteButton
          workerId={worker._id}
          className="absolute top-4 right-4 text-brand-ink"
        />
      </div>

      {/* Logged-out visitors: log in to see the Call button's number */}
      {status === "signed-out" && (
        <Alert>
          <Phone className="text-brand-indigo" />
          <AlertDescription>{t("phoneHidden")}</AlertDescription>
        </Alert>
      )}

      {/* Free slots + "Request service" (Phase 5) */}
      <WorkerBooking worker={worker} />

      <div className="grid gap-6 md:grid-cols-[1fr_16rem]">
        <Card>
          <CardHeader>
            <CardTitle>{tDetails("about")}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <p className="whitespace-pre-line">{worker.description}</p>
            {worker.skills.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {worker.skills.map((s) => (
                  <Badge key={s} variant="outline">
                    {s}
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex flex-col gap-4 text-sm">
            <Fact icon={BriefcaseBusiness} label={tDetails("experience")}>
              {t("experience", { count: worker.experienceYears })}
            </Fact>
            <Fact icon={BriefcaseBusiness} label={t("jobsDone")}>
              {worker.completedJobs}
            </Fact>
            <Fact icon={CalendarDays} label={t("memberSince")}>
              {format.dateTime(new Date(worker.memberSince), {
                month: "long",
                year: "numeric",
              })}
            </Fact>
          </CardContent>
        </Card>
      </div>

      {/* Work photos */}
      <Card>
        <CardHeader>
          <CardTitle>{tDetails("portfolio")}</CardTitle>
        </CardHeader>
        <CardContent>
          {worker.portfolio.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {tDetails("noPortfolio")}
            </p>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {worker.portfolio.map((image) => (
                <li
                  key={image.publicId}
                  className="relative aspect-square overflow-hidden rounded-lg border"
                >
                  <a
                    href={image.url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={tDetails("portfolio")}
                  >
                    <Image
                      src={thumbnail(image.url)}
                      alt=""
                      fill
                      sizes="200px"
                      className="object-cover"
                    />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Reviews (Phase 7) */}
      <WorkerReviews
        workerId={worker._id}
        ratingAvg={worker.ratingAvg}
        ratingCount={worker.ratingCount}
      />

      {/* Complaint to the admin — not on your own profile */}
      {!isOwn(worker._id) && (
        <ReportButton
          target={{ targetType: "worker", workerId: worker._id }}
          label={tReports("reportWorker")}
        />
      )}
    </div>
  );
}

function Fact({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof MapPin;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="mt-0.5 size-4 text-brand-indigo" />
      <div className="flex flex-col">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium">{children}</span>
      </div>
    </div>
  );
}
