"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Languages, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { setLocale } from "@/i18n/actions";

// English ⇄ മലയാളം. Saves the choice in a cookie (Server Action), then
// router.refresh() re-renders the page on the server with the new language.
export function LanguageToggle() {
  const locale = useLocale();
  const t = useTranslations("nav");
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function toggle() {
    const next = locale === "en" ? "ml" : "en";
    startTransition(async () => {
      try {
        await setLocale(next);
        router.refresh();
      } catch (err) {
        console.error("[i18n] Could not change language:", err);
        toast.error("Could not change language / ഭാഷ മാറ്റാൻ കഴിഞ്ഞില്ല");
      }
    });
  }

  return (
    <Button variant="ghost" size="sm" onClick={toggle} disabled={pending} aria-label={t("switchLanguageLabel")}>
      {pending ? <Loader2 className="animate-spin" /> : <Languages />}
      {/* Phones: icon only (aria-label still says what it does) */}
      <span className="hidden sm:inline">{t("switchLanguage")}</span>
    </Button>
  );
}
