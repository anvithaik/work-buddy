"use client";

import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";

export function PageLoader() {
  const t = useTranslations("common");
  return (
    <div className="flex flex-1 items-center justify-center gap-2 py-24 text-muted-foreground" role="status">
      <Loader2 className="size-5 animate-spin text-brand-cyan-dark" />
      {t("loading")}
    </div>
  );
}
