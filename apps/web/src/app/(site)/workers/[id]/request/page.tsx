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

// One text value from the address bar (?date=…), or undefined.
function one(v: string | string[] | undefined, max = 500): string | undefined {
  const text = Array.isArray(v) ? v[0] : v;
  return text && text.length <= max ? text : undefined;
}

// /workers/<id>/request — the "Request service" form.
// The AI Assistant's "Contact worker" button opens it pre-filled, e.g.
//   ?category=<id>&slotId=<id>&date=2026-12-10&time=10:00&district=ernakulam&pincode=682001&note=…
// These are only suggestions: the customer can change everything, and the form +
// API still check every value.
export default async function RequestPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const worker = await getWorker((await params).id);
  if (!worker) notFound();
  const q = await searchParams;
  return (
    <RequestForm
      worker={worker}
      prefill={{
        categoryId: one(q.category, 24),
        slotId: one(q.slotId, 24),
        date: one(q.date, 10),
        time: one(q.time, 5),
        district: one(q.district, 40),
        pincode: one(q.pincode, 6),
        note: one(q.note),
      }}
    />
  );
}
