import { getLocale, getTranslations } from "next-intl/server";
import {
  AirVent,
  CircleAlert,
  CircleEllipsis,
  Droplets,
  Hammer,
  Paintbrush,
  Sparkles,
  WashingMachine,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { env } from "@/lib/env";

// A category as GET /categories returns it.
interface Category {
  _id: string;
  slug: string;
  icon: string;
  name: { en: string; ml: string };
}

// The database stores the Lucide icon NAME ("Zap"); this turns it into the icon.
const ICONS: Record<string, LucideIcon> = {
  Zap,
  Droplets,
  Hammer,
  Paintbrush,
  Wrench,
  AirVent,
  Sparkles,
  WashingMachine,
  CircleEllipsis,
};

async function loadCategories(): Promise<Category[] | null> {
  try {
    const res = await fetch(`${env.NEXT_PUBLIC_API_URL}/categories`, {
      next: { revalidate: 300 }, // ask the API again at most every 5 minutes
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`GET /categories → ${res.status}`);
    return (await res.json()) as Category[];
  } catch (err) {
    // Not silent: logged on the server, and the page shows a friendly message.
    console.error("[home] Could not load categories:", err);
    return null;
  }
}

// Server Component: the categories come straight from our API (the 8 seeded ones).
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
      {categories.map((category) => {
        const Icon = ICONS[category.icon] ?? Wrench;
        return (
          <li
            key={category._id}
            className="flex flex-col items-center gap-3 rounded-xl border bg-card p-5 text-center shadow-xs"
          >
            <span className="flex size-12 items-center justify-center rounded-full bg-brand-cyan/15 text-brand-cyan-dark">
              <Icon className="size-6" />
            </span>
            <span className="font-medium">{locale === "ml" ? category.name.ml : category.name.en}</span>
          </li>
        );
      })}
    </ul>
  );
}
