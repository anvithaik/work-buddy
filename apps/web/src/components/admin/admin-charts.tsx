"use client";

import { useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

// Small hand-made charts for the admin dashboard (no chart library needed for
// a few dozen bars). One colour (brand indigo) — every chart shows ONE measure,
// so there is no legend; the title says what the bars are.

// "2026-12-03" → "3 Dec" / "ഡിസം 3" (the date is already an Indian date, so format it as UTC).
function useShortDate() {
  const locale = useLocale();
  const fmt = new Intl.DateTimeFormat(locale === "ml" ? "ml-IN" : "en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
  return (date: string) => fmt.format(new Date(`${date}T00:00:00Z`));
}

// A round top for the y-axis: 1, 2, 4, 5, 10, 20, 40, 50, 100 …
function niceMax(max: number): number {
  if (max <= 1) return 1;
  const pow = 10 ** Math.floor(Math.log10(max));
  for (const step of [1, 2, 4, 5, 10]) if (step * pow >= max) return step * pow;
  return 10 * pow;
}

// ---------------------------------------------------------------------------
// Vertical bars, one per day (last 30 days). Hover / tap a day → tooltip.
// ---------------------------------------------------------------------------
export function DailyBarChart({
  title,
  points,
  tooltip,
}: {
  title: string;
  points: { date: string; value: number }[];
  tooltip: (value: number) => string; // "2 requests"
}) {
  const t = useTranslations("adminStats");
  const shortDate = useShortDate();
  const [active, setActive] = useState<number | null>(null);

  const total = points.reduce((sum, p) => sum + p.value, 0);
  const top = niceMax(Math.max(0, ...points.map((p) => p.value)));
  const n = points.length;
  const hovered = active === null ? null : points[active];

  return (
    <figure className="flex flex-col gap-3 rounded-lg border p-4">
      <figcaption className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium">{title}</span>
        <span className="text-xs text-muted-foreground">{t("last30")}</span>
      </figcaption>
      <p className="text-2xl font-semibold text-brand-ink">
        {total}
        <span className="ml-1.5 text-xs font-normal text-muted-foreground">{t("inPeriod")}</span>
      </p>

      {/* Plot: y-axis labels on the left, bars on the right */}
      <div className="flex gap-2" aria-hidden="true">
        <div className="flex h-32 flex-col justify-between text-right text-[10px] leading-none text-muted-foreground tabular-nums">
          <span>{top}</span>
          <span>0</span>
        </div>
        <div className="relative h-32 flex-1" onMouseLeave={() => setActive(null)}>
          {/* recessive grid: top line + baseline */}
          <div className="absolute inset-x-0 top-0 border-t border-dashed border-border" />
          <div className="absolute inset-x-0 bottom-0 border-t border-border" />

          <div className="absolute inset-0 flex items-end gap-[2px]">
            {points.map((p, i) => (
              // The whole column is the hover/tap target (bigger than the bar).
              <div
                key={p.date}
                className="flex h-full flex-1 items-end justify-center"
                onMouseEnter={() => setActive(i)}
                onTouchStart={() => setActive(i)}
              >
                <div
                  className={cn(
                    "w-full max-w-4 rounded-t-[4px] transition-colors", // thin bars, even on wide screens
                    active === i ? "bg-brand-ink-light" : "bg-brand-indigo",
                  )}
                  style={{ height: p.value > 0 ? `${(p.value / top) * 100}%` : 0 }}
                />
              </div>
            ))}
          </div>

          {hovered && active !== null && (
            <div
              className="pointer-events-none absolute -top-2 z-10 -translate-y-full rounded-md border bg-popover px-2 py-1 text-xs whitespace-nowrap text-popover-foreground shadow-md"
              style={{
                left: `${((active + 0.5) / n) * 100}%`,
                // keep the tooltip inside the chart near the left/right edges
                transform: `translate(${active < n * 0.2 ? "-10%" : active > n * 0.8 ? "-90%" : "-50%"}, -100%)`,
              }}
            >
              <span className="text-muted-foreground">{shortDate(hovered.date)} · </span>
              <span className="font-medium">{tooltip(hovered.value)}</span>
            </div>
          )}
        </div>
      </div>

      {/* x-axis: first day, middle, today */}
      <div className="flex justify-between pl-6 text-[10px] text-muted-foreground" aria-hidden="true">
        <span>{shortDate(points[0].date)}</span>
        <span>{shortDate(points[Math.floor(n / 2)].date)}</span>
        <span>{t("today")}</span>
      </div>

      {/* The same numbers as a table, for screen readers */}
      <table className="sr-only">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th>{t("date")}</th>
            <th>{t("count")}</th>
          </tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.date}>
              <td>{shortDate(p.date)}</td>
              <td>{p.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

// ---------------------------------------------------------------------------
// Horizontal bars: label + number, bar underneath. The number is written on every row,
// so the chart can be read without hovering.
// ---------------------------------------------------------------------------
export function HorizontalBarChart({
  title,
  rows,
  empty,
}: {
  title: string;
  rows: { key: string; label: ReactNode; value: number }[];
  empty?: string;
}) {
  const top = Math.max(1, ...rows.map((r) => r.value));

  return (
    <figure className="flex flex-col gap-3 rounded-lg border p-4">
      <figcaption className="text-sm font-medium">{title}</figcaption>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((r) => (
            // Name + number on one line, the bar under it at full width (works on phones too).
            <li key={r.key} className="flex flex-col gap-1.5">
              <span className="flex items-center justify-between gap-3 text-sm">
                <span className="min-w-0 truncate">{r.label}</span>
                <span className="font-semibold tabular-nums">{r.value}</span>
              </span>
              <span className="h-2 rounded-full bg-muted">
                <span
                  className="block h-full rounded-full bg-brand-indigo"
                  style={{ width: r.value > 0 ? `max(${(r.value / top) * 100}%, 6px)` : 0 }}
                />
              </span>
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}
