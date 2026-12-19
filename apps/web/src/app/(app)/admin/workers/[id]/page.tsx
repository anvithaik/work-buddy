import { getTranslations } from "next-intl/server";
import { WorkerReview } from "@/components/admin/worker-review";

export async function generateMetadata() {
  const t = await getTranslations("admin");
  return { title: t("listTitle") };
}

// /admin/workers/<application id> — review one application.
// In Next.js 16, `params` is a Promise.
export default async function AdminWorkerReviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <WorkerReview id={id} />;
}
