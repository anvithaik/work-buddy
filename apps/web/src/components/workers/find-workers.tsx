"use client";

import { useEffect, useState, type FormEvent } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Loader2, Search, SearchX, X } from "lucide-react";
import {
  KERALA_DISTRICTS,
  KERALA_PINCODE_REGEX,
  WORKER_SORTS,
  type WorkerSort,
} from "@workbuddy/shared";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api } from "@/lib/api";
import { useCategories } from "@/lib/use-categories";
import type { WorkerCardData, WorkerSearchResult } from "@/lib/worker-types";
import { WorkerCard } from "./worker-card";

// Every filter lives in the URL (/workers?category=plumber&district=kannur), so a
// search can be shared as a link and the browser Back button works.
const FILTER_KEYS = [
  "q",
  "category",
  "district",
  "pincode",
  "minExperience",
  "minRating",
  "availability",
] as const;
type FilterKey = (typeof FILTER_KEYS)[number];
type Filters = Record<FilterKey, string>;

const ALL = "all"; // dropdown value meaning "no filter" (a dropdown can't use "")
const EXPERIENCE_OPTIONS = ["1", "3", "5", "10"];
const RATING_OPTIONS = ["3", "4", "4.5"];

function filtersFrom(params: URLSearchParams): Filters {
  return Object.fromEntries(
    FILTER_KEYS.map((k) => [k, params.get(k) ?? ""]),
  ) as Filters;
}

interface Results {
  key: string; // which search these results belong to
  items: WorkerCardData[];
  total: number;
  page: number;
  hasMore: boolean;
}

export function FindWorkers() {
  const t = useTranslations("workers");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const key = params.toString(); // changes whenever a filter or the sort changes
  const sort = (WORKER_SORTS as readonly string[]).includes(
    params.get("sort") ?? "",
  )
    ? (params.get("sort") as WorkerSort)
    : "best";

  const [results, setResults] = useState<Results | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [retry, setRetry] = useState(0);

  // New search (URL changed) → load page 1.
  useEffect(() => {
    let cancelled = false;
    api
      .get<WorkerSearchResult>("/workers", {
        params: Object.fromEntries(new URLSearchParams(key)),
      })
      .then(({ data }) => {
        if (!cancelled)
          setResults({
            key,
            items: data.items,
            total: data.total,
            page: 1,
            hasMore: data.hasMore,
          });
      })
      .catch((err: unknown) => {
        console.error("[find-workers] Search failed:", err);
        if (!cancelled) setFailedKey(key);
      });
    return () => {
      cancelled = true;
    };
  }, [key, retry]);

  // "Load more" → the next 12, added below the ones already shown.
  async function loadMore() {
    if (!results) return;
    setLoadingMore(true);
    try {
      const page = results.page + 1;
      const { data } = await api.get<WorkerSearchResult>("/workers", {
        params: { ...Object.fromEntries(new URLSearchParams(key)), page },
      });
      setResults({
        ...results,
        items: [...results.items, ...data.items],
        page,
        hasMore: data.hasMore,
      });
    } catch (err) {
      console.error("[find-workers] Load more failed:", err);
      setFailedKey(key);
    } finally {
      setLoadingMore(false);
    }
  }

  // Put new filters/sort into the URL (empty ones are left out).
  function go(filters: Partial<Filters>, newSort: WorkerSort = sort) {
    const next = new URLSearchParams();
    for (const k of FILTER_KEYS) {
      const value = filters[k]?.trim();
      if (value) next.set(k, value);
    }
    if (newSort !== "best") next.set("sort", newSort);
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, {
      scroll: false,
    });
  }

  const current = results?.key === key ? results : null; // results of an OLD search are not shown
  const failed = failedKey === key;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-10">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold text-brand-ink dark:text-white">
          {t("title")}
        </h1>
        <p className="text-muted-foreground">{t("subtitle")}</p>
      </div>

      {/* key={key}: the form starts fresh from the URL whenever the URL changes (e.g. Back button) */}
      <FilterForm
        key={key}
        initial={filtersFrom(params)}
        onSearch={(f) => go(f)}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {current ? t("resultCount", { count: current.total }) : " "}
        </p>
        <div className="flex items-center gap-2">
          <Label htmlFor="sort" className="text-sm text-muted-foreground">
            {t("sortLabel")}
          </Label>
          <Select
            value={sort}
            onValueChange={(v) => go(filtersFrom(params), v as WorkerSort)}
          >
            <SelectTrigger id="sort" className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {WORKER_SORTS.map((s) => (
                <SelectItem key={s} value={s}>
                  {t(`sort.${s}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {failed ? (
        <Alert variant="destructive">
          <AlertDescription>
            {t("loadError")}
            <Button
              variant="outline"
              size="sm"
              className="mt-2"
              onClick={() => {
                setFailedKey(null);
                setRetry((n) => n + 1);
              }}
            >
              {tCommon("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : !current ? (
        <div className="flex justify-center py-16">
          <Loader2 className="size-8 animate-spin text-brand-indigo" />
        </div>
      ) : current.items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed p-10 text-center">
          <SearchX className="size-10 text-muted-foreground" />
          <p className="font-medium">{t("noResults")}</p>
          <p className="text-sm text-muted-foreground">{t("noResultsHint")}</p>
          <Button variant="outline" onClick={() => go({}, "best")}>
            <X />
            {t("clearFilters")}
          </Button>
        </div>
      ) : (
        <>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {current.items.map((worker) => (
              <li key={worker._id}>
                <WorkerCard worker={worker} />
              </li>
            ))}
          </ul>
          {current.hasMore && (
            <Button
              variant="outline"
              className="self-center"
              onClick={() => void loadMore()}
              disabled={loadingMore}
            >
              {loadingMore && <Loader2 className="animate-spin" />}
              {t("loadMore")}
            </Button>
          )}
        </>
      )}
    </div>
  );
}

// The filter panel. Typing does nothing until "Search" is pressed.
function FilterForm({
  initial,
  onSearch,
}: {
  initial: Filters;
  onSearch: (filters: Filters) => void;
}) {
  const t = useTranslations("workers");
  const tForm = useTranslations("worker.form");
  const tValidation = useTranslations("worker.validation");
  const locale = useLocale();
  const { categories } = useCategories();
  const [f, setF] = useState<Filters>(initial);
  const [pinError, setPinError] = useState(false);
  const set = (k: FilterKey) => (value: string) =>
    setF((prev) => ({ ...prev, [k]: value === ALL ? "" : value }));

  function submit(e: FormEvent) {
    e.preventDefault();
    // A half-typed PIN would be rejected by the API → explain it here instead.
    if (f.pincode && !KERALA_PINCODE_REGEX.test(f.pincode)) {
      setPinError(true);
      return;
    }
    onSearch(f);
  }

  // A dropdown with an "Any" option first.
  const dropdown = (
    k: FilterKey,
    label: string,
    options: { value: string; label: string }[],
  ) => (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={k}>{label}</Label>
      <Select value={f[k] || ALL} onValueChange={set(k)}>
        <SelectTrigger id={k} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>{t("any")}</SelectItem>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-4 rounded-xl border bg-card p-4 shadow-xs"
    >
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={f.q}
            onChange={(e) => set("q")(e.target.value)}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchPlaceholder")}
            className="h-10 pl-9"
            maxLength={60}
          />
        </div>
        <Button
          type="submit"
          className="h-10 bg-brand-indigo px-6 text-white shadow-sm shadow-brand-indigo/25 hover:bg-brand-indigo/90"
        >
          <Search />
          {t("searchButton")}
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {dropdown(
          "category",
          tForm("categories"),
          (categories ?? []).map((c) => ({
            value: c.slug,
            label: locale === "ml" ? c.name.ml : c.name.en,
          })),
        )}
        {dropdown(
          "district",
          tForm("district"),
          KERALA_DISTRICTS.map((d) => ({
            value: d.value,
            label: locale === "ml" ? d.ml : d.en,
          })),
        )}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="pincode">{t("nearPin")}</Label>
          <Input
            id="pincode"
            value={f.pincode}
            onChange={(e) => {
              setPinError(false);
              set("pincode")(e.target.value.replace(/\D/g, "").slice(0, 6));
            }}
            inputMode="numeric"
            placeholder="670001"
            aria-invalid={pinError}
          />
          {pinError && (
            <p className="text-xs text-destructive">{tValidation("pincode")}</p>
          )}
        </div>
        {dropdown(
          "minExperience",
          t("minExperience"),
          EXPERIENCE_OPTIONS.map((y) => ({
            value: y,
            label: t("yearsPlus", { count: Number(y) }),
          })),
        )}
        {dropdown(
          "minRating",
          t("minRating"),
          RATING_OPTIONS.map((r) => ({ value: r, label: `★ ${r}+` })),
        )}
        {dropdown(
          "availability",
          t("availabilityLabel"),
          (["available", "busy"] as const).map((a) => ({
            value: a,
            label: t(`availability.${a}`),
          })),
        )}
      </div>
    </form>
  );
}
