import { getTranslations } from "next-intl/server";
import { SavedWorkers } from "@/components/workers/saved-workers";

export async function generateMetadata() {
  const t = await getTranslations("favorites");
  return { title: t("title") };
}

// /dashboard/favorites — protected by dashboard/layout.tsx (logged-in users only).
export default function FavoritesPage() {
  return <SavedWorkers />;
}
