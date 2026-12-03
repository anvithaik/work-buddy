import { cache } from "react";
import { notFound } from "next/navigation";
import { WorkerProfile } from "@/components/workers/worker-profile";
import { serverGet } from "@/lib/server-api";
import type { PublicWorker } from "@/lib/worker-types";

// cache(): the title (generateMetadata) and the page share ONE API call.
const getWorker = cache((id: string) =>
  serverGet<PublicWorker>(`/workers/${encodeURIComponent(id)}`),
);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const worker = await getWorker((await params).id);
  return { title: worker?.name ?? "404" };
}

// /workers/<id> — public worker profile. Unknown / not approved → 404 page.
export default async function WorkerProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const worker = await getWorker((await params).id);
  if (!worker) notFound();
  return <WorkerProfile worker={worker} />;
}
