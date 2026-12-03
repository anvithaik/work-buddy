import { getTranslations } from "next-intl/server";
import { BecomeWorker } from "@/components/dashboard/become-worker";

export async function generateMetadata() {
  const t = await getTranslations("becomeWorker");
  return { title: t("title") };
}

export default function BecomeWorkerPage() {
  return <BecomeWorker />;
}
