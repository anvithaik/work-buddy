import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PageLoader } from "@/components/auth/page-loader";
import { FindWorkers } from "@/components/workers/find-workers";

export async function generateMetadata() {
  const t = await getTranslations("workers");
  return { title: t("title") };
}

// /workers — Find Workers (public, no login needed).
// Suspense: FindWorkers reads the URL (?category=...), which Next.js requires to be wrapped.
export default function FindWorkersPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <FindWorkers />
    </Suspense>
  );
}
