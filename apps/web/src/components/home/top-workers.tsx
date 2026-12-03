import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WorkerCard } from "@/components/workers/worker-card";
import { serverGet } from "@/lib/server-api";
import type { WorkerSearchResult } from "@/lib/worker-types";

// Home page: the 4 best-rated approved workers. Hidden when there are none yet,
// or when the API can't be reached (logged on the server — the rest of Home still works).
export async function TopWorkers() {
  const t = await getTranslations("home");
  let result: WorkerSearchResult | null = null;
  try {
    result = await serverGet<WorkerSearchResult>(
      "/workers?sort=rating&limit=4",
      60,
    );
  } catch (err) {
    console.error("[home] Could not load top workers:", err);
  }
  if (!result || result.items.length === 0) return null;

  return (
    <section
      id="top-workers"
      className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-16 md:py-20"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h2 className="text-3xl font-semibold text-brand-navy dark:text-white">
            {t("topWorkers")}
          </h2>
          <p className="text-muted-foreground">{t("topWorkersHint")}</p>
        </div>
        <Button asChild variant="outline">
          <Link href="/workers">
            {t("seeAllWorkers")}
            <ArrowRight />
          </Link>
        </Button>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {result.items.map((worker) => (
          <li key={worker._id}>
            <WorkerCard worker={worker} />
          </li>
        ))}
      </ul>
    </section>
  );
}
