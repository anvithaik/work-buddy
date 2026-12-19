"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { MapPin, Search } from "lucide-react";
import { KERALA_DISTRICTS } from "@workbuddy/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const ALL = "all";

// Home page search box: "what do you need?" + district → opens Find Workers with those filters.
// (Malayalam voice search is added in Phase 8.)
export function HomeSearch() {
  const t = useTranslations("workers");
  const tHome = useTranslations("home");
  const locale = useLocale();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [district, setDistrict] = useState(ALL);

  function submit(e: FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (district !== ALL) params.set("district", district);
    router.push(`/workers${params.size ? `?${params}` : ""}`);
  }

  return (
    <form
      onSubmit={submit}
      role="search"
      className="flex w-full max-w-3xl flex-col gap-2 rounded-2xl bg-white p-2 shadow-lg sm:flex-row"
    >
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={tHome("searchPlaceholder")}
          aria-label={tHome("searchPlaceholder")}
          maxLength={60}
          className="h-11 border-0 pl-9 text-brand-ink shadow-none focus-visible:ring-0"
        />
      </div>
      <Select value={district} onValueChange={setDistrict}>
        <SelectTrigger
          className="h-11! w-full border-0 text-brand-ink shadow-none sm:w-52 *:data-[slot=select-value]:flex-1"
          aria-label={t("district")}
        >
          <MapPin className="text-muted-foreground" />
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>{t("allDistricts")}</SelectItem>
          {KERALA_DISTRICTS.map((d) => (
            <SelectItem key={d.value} value={d.value}>
              {locale === "ml" ? d.ml : d.en}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button
        type="submit"
        className="h-11 bg-brand-coral px-6 text-brand-ink hover:bg-brand-coral/85"
      >
        <Search />
        {t("searchButton")}
      </Button>
    </form>
  );
}
