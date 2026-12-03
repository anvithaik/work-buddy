import { getTranslations } from "next-intl/server";
import { Logo } from "./logo";

export async function Footer() {
  const t = await getTranslations("footer");
  const tCommon = await getTranslations("common");
  return (
    <footer className="border-t border-brand-navy-light bg-brand-navy text-white/70">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <Logo light />
          <p className="text-sm">{tCommon("tagline")}</p>
        </div>
        <div className="text-sm sm:text-right">
          <p>{t("rights", { year: new Date().getFullYear() })}</p>
          <p className="text-brand-cyan">{t("madeIn")}</p>
        </div>
      </div>
    </footer>
  );
}
