import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Heart } from "lucide-react";
import { Logo } from "./logo";

export async function Footer() {
  const t = await getTranslations("footer");
  const tNav = await getTranslations("nav");
  const tCommon = await getTranslations("common");

  const columns = [
    {
      title: t("explore"),
      links: [
        { href: "/", label: tNav("home") },
        { href: "/workers", label: tNav("findWorkers") },
        { href: "/services", label: tNav("services") },
      ],
    },
    {
      title: t("account"),
      links: [
        { href: "/login", label: tNav("login") },
        { href: "/register", label: tNav("register") },
        { href: "/become-worker", label: t("becomeWorker") },
      ],
    },
  ];

  return (
    <footer className="relative overflow-hidden bg-brand-ink text-white/70">
      <div className="pointer-events-none absolute -bottom-32 -left-20 size-96 rounded-full bg-brand-indigo/30 blur-3xl" />
      <div className="relative mx-auto grid w-full max-w-6xl gap-10 px-4 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-3 lg:col-span-2">
          <Logo light />
          <p className="max-w-sm text-sm">{tCommon("tagline")}</p>
        </div>
        {columns.map((col) => (
          <div key={col.title} className="flex flex-col gap-3">
            <p className="text-sm font-semibold text-white">{col.title}</p>
            <ul className="flex flex-col gap-2 text-sm">
              {col.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="transition-colors hover:text-brand-coral">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="relative border-t border-white/10">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-5 text-xs sm:flex-row sm:items-center sm:justify-between">
          <p>{t("rights", { year: new Date().getFullYear() })}</p>
          <p className="flex items-center gap-1.5 text-brand-coral">
            <Heart className="size-3.5 fill-current" />
            {t("madeIn")}
          </p>
        </div>
      </div>
    </footer>
  );
}
