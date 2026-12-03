"use client";

import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { KERALA_DISTRICTS, OTHER_CATEGORY_SLUG } from "@workbuddy/shared";
import { Badge } from "@/components/ui/badge";
import { thumbnail } from "@/lib/upload";
import type { Category, WorkerApplication } from "@/lib/worker-types";

export function districtName(value: string, locale: string): string {
  const d = KERALA_DISTRICTS.find((x) => x.value === value);
  return d ? (locale === "ml" ? d.ml : d.en) : value;
}

// Category name in the current language; "Other" shows what the worker typed: "Other: Welding".
export function categoryLabel(
  c: Category,
  locale: string,
  otherService?: string,
): string {
  const name = locale === "ml" ? c.name.ml : c.name.en;
  return c.slug === OTHER_CATEGORY_SLUG && otherService
    ? `${name}: ${otherService}`
    : name;
}

// Read-only view of a worker application (used on the worker's status page AND by admin).
export function WorkerDetails({
  application,
}: {
  application: WorkerApplication;
}) {
  const t = useTranslations("worker.details");
  const locale = useLocale();
  const a = application;

  const rows = [
    { label: t("experience"), value: t("years", { count: a.experienceYears }) },
    {
      label: t("location"),
      value: `${districtName(a.district, locale)} · ${a.pincode}`,
    },
    { label: t("phone"), value: a.contactPhone },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-4">
        <div className="relative size-20 shrink-0 overflow-hidden rounded-full border-2 border-brand-coral/50">
          <Image
            src={thumbnail(a.profilePhoto.url, 200)}
            alt=""
            fill
            sizes="80px"
            className="object-cover"
          />
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-sm text-muted-foreground">
            {t("categories")}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {a.categories.map((c) => (
              <Badge key={c._id} className="bg-brand-indigo/10 text-brand-indigo">
                {categoryLabel(c, locale, a.otherService)}
              </Badge>
            ))}
          </div>
        </div>
      </div>

      <dl className="grid gap-3 sm:grid-cols-[10rem_1fr]">
        {rows.map((row) => (
          <div key={row.label} className="contents">
            <dt className="text-sm text-muted-foreground">{row.label}</dt>
            <dd className="font-medium">{row.value}</dd>
          </div>
        ))}
        {a.skills.length > 0 && (
          <div className="contents">
            <dt className="text-sm text-muted-foreground">{t("skills")}</dt>
            <dd className="flex flex-wrap gap-1.5">
              {a.skills.map((s) => (
                <Badge key={s} variant="outline">
                  {s}
                </Badge>
              ))}
            </dd>
          </div>
        )}
        <div className="contents">
          <dt className="text-sm text-muted-foreground">{t("about")}</dt>
          <dd className="whitespace-pre-line">{a.description}</dd>
        </div>
      </dl>

      <div className="flex flex-col gap-2">
        <span className="text-sm text-muted-foreground">{t("portfolio")}</span>
        {a.portfolio.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noPortfolio")}</p>
        ) : (
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {a.portfolio.map((image) => (
              <li
                key={image.publicId}
                className="relative aspect-square overflow-hidden rounded-lg border"
              >
                {/* click → full-size photo in a new tab (admin can inspect it) */}
                <a href={image.url} target="_blank" rel="noreferrer">
                  <Image
                    src={thumbnail(image.url)}
                    alt=""
                    fill
                    sizes="160px"
                    className="object-cover"
                  />
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
