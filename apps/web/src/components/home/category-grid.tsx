import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { CircleAlert } from "lucide-react";
import { CategoryIcon } from "@/components/category-icon";
import { serverGet } from "@/lib/server-api";
import type { Category } from "@/lib/worker-types";

async function loadCategories(): Promise<Category[] | null> {
  try {
    return await serverGet<Category[]>("/categories", 300); // ask the API at most every 5 minutes
  } catch (err) {
    // Not silent: logged on the server, and the page shows a friendly message.
    console.error("[home] Could not load categories:", err);
    return null;
  }
}

// Server Component: the categories come straight from our API.
// Each card opens Find Workers filtered to that category.
export async function CategoryGrid() {
  const [categories, locale, t] = await Promise.all([
    loadCategories(),
    getLocale(),
    getTranslations("home.categories"),
  ]);

  if (!categories) {
    return (
      <p className="flex items-center gap-2 rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
        <CircleAlert className="size-4" />
        {t("error")}
      </p>
    );
  }

  return (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4">
      {categories.map((category) => (
        <li key={category._id}>
          <Link
            href={`/workers?category=${category.slug}`}
            className="group flex h-full flex-col items-center gap-3 rounded-xl border bg-card p-5 text-center shadow-xs transition-all hover:-translate-y-0.5 hover:border-brand-indigo/40 hover:shadow-md"
          >
            <span className="flex size-12 items-center justify-center rounded-full bg-brand-indigo/10 text-brand-indigo">
              <CategoryIcon name={category.icon} className="size-6" />
            </span>
            <span className="font-medium group-hover:text-brand-indigo">
              {locale === "ml" ? category.name.ml : category.name.en}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
