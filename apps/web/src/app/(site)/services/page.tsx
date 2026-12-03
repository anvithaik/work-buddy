import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { ChevronRight } from "lucide-react";
import { CategoryIcon } from "@/components/category-icon";
import { serverGet } from "@/lib/server-api";
import type { Category } from "@/lib/worker-types";

export async function generateMetadata() {
  const t = await getTranslations("services");
  return { title: t("title") };
}

// /services — every service category with how many approved workers offer it.
// Click → Find Workers filtered to that category.
export default async function ServicesPage() {
  const [t, locale, categories, counts] = await Promise.all([
    getTranslations("services"),
    getLocale(),
    serverGet<Category[]>("/categories", 300),
    serverGet<Record<string, number>>("/workers/category-counts", 60),
  ]);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-10">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold text-brand-ink dark:text-white">
          {t("title")}
        </h1>
        <p className="text-muted-foreground">{t("subtitle")}</p>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(categories ?? []).map((c) => {
          const count = counts?.[c.slug] ?? 0;
          return (
            <li key={c._id}>
              <Link
                href={`/workers?category=${c.slug}`}
                className="group flex items-center gap-4 rounded-xl border bg-card p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-brand-indigo/40 hover:shadow-md"
              >
                <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-indigo/10 text-brand-indigo">
                  <CategoryIcon name={c.icon} className="size-6" />
                </span>
                <span className="flex flex-1 flex-col">
                  <span className="font-medium group-hover:text-brand-indigo">
                    {locale === "ml" ? c.name.ml : c.name.en}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {t("workerCount", { count })}
                  </span>
                </span>
                <ChevronRight className="size-5 text-muted-foreground" />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
