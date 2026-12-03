import { cache } from "react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { RequestForm } from "@/components/requests/request-form";
import { serverGet } from "@/lib/server-api";
import type { PublicWorker } from "@/lib/worker-types";

// No caching: availability (Offline/Busy) must be fresh when someone books.
const getWorker = cache((id: string) =>
  serverGet<PublicWorker>(`/workers/${encodeURIComponent(id)}`, 0),
);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const t = await getTranslations("booking");
  const worker = await getWorker((await params).id);
  return { title: worker ? t("formTitle", { name: worker.name }) : "404" };
}

// /workers/<id>/request — the "Request service" form.
export default async function RequestPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const worker = await getWorker((await params).id);
  if (!worker) notFound();
  return <RequestForm worker={worker} />;
}
