import { getTranslations } from "next-intl/server";
import { AvailabilityManager } from "@/components/requests/availability-manager";

export async function generateMetadata() {
  const t = await getTranslations("availability");
  return { title: t("title") };
}

// /worker/availability — Available/Busy/Offline + time slots (approved workers only).
export default function AvailabilityPage() {
  return <AvailabilityManager />;
}
