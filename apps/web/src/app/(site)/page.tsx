import { getTranslations } from "next-intl/server";
import {
  BadgeCheck,
  Bell,
  CalendarClock,
  CheckCircle2,
  Languages,
  MapPin,
  MessageCircle,
  Mic,
  Sparkles,
  Star,
} from "lucide-react";
import { CategoryGrid } from "@/components/home/category-grid";
import { HeroActions } from "@/components/home/hero-actions";
import { HomeSearch } from "@/components/home/home-search";
import { TopWorkers } from "@/components/home/top-workers";

// Public Home page (no login needed):
// hero → about → features → how it works → categories → find & connect → get started
export default async function HomePage() {
  const t = await getTranslations("home");

  const points = [
    { icon: BadgeCheck, text: t("point1") },
    { icon: MapPin, text: t("point2") },
    { icon: Languages, text: t("point3") },
  ];
  const stats = [1, 2, 3].map((n) => ({
    title: t(`about.stat${n}`),
    desc: t(`about.stat${n}Desc`),
  }));
  const features = [
    { key: "verified", icon: BadgeCheck },
    { key: "ai", icon: Sparkles },
    { key: "voice", icon: Mic },
    { key: "location", icon: MapPin },
    { key: "slots", icon: CalendarClock },
    { key: "chat", icon: MessageCircle },
    { key: "reviews", icon: Star },
    { key: "notifications", icon: Bell },
  ] as const;
  // Three feature highlights shown as floating cards beside the hero text.
  const heroCards = [
    { key: "verified", icon: BadgeCheck, className: "lg:translate-x-10" },
    { key: "slots", icon: CalendarClock, className: "" },
    { key: "chat", icon: MessageCircle, className: "lg:translate-x-16" },
  ] as const;
  const steps = {
    users: ["u1", "u2", "u3", "u4"],
    workers: ["w1", "w2", "w3", "w4"],
  } as const;
  const connectPoints = ["b1", "b2", "b3", "b4"] as const;

  return (
    <>
      {/* 1. Hero */}
      <section className="relative overflow-hidden bg-linear-to-br from-brand-ink via-brand-ink-light to-brand-indigo text-white">
        {/* soft glows + dotted texture in the background */}
        <div className="pointer-events-none absolute -top-32 -right-24 size-[30rem] rounded-full bg-brand-coral/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -left-24 size-[26rem] rounded-full bg-brand-indigo/40 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgb(255_255_255/0.08)_1px,transparent_1px)] [background-size:22px_22px]" />

        <div className="relative mx-auto grid w-full max-w-6xl items-center gap-12 px-4 py-20 sm:py-24 lg:grid-cols-[1.25fr_1fr]">
          <div className="flex flex-col gap-7">
            <span className="flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-sm backdrop-blur">
              <span className="size-2 rounded-full bg-brand-coral" />
              {t("badge")}
            </span>
            <h1 className="max-w-3xl text-4xl leading-tight font-bold tracking-tight sm:text-5xl lg:text-6xl">
              {t("title")}
            </h1>
            <p className="max-w-2xl text-lg text-white/75">{t("subtitle")}</p>
            <HomeSearch />
            <HeroActions />
            <ul className="flex flex-col gap-3 pt-2 text-sm text-white/80 sm:flex-row sm:flex-wrap sm:gap-6">
              {points.map((point) => (
                <li key={point.text} className="flex items-center gap-2">
                  <point.icon className="size-5 text-brand-coral" />
                  {point.text}
                </li>
              ))}
            </ul>
          </div>

          <ul className="hidden flex-col gap-4 lg:flex" aria-hidden="true">
            {heroCards.map(({ key, icon: Icon, className }) => (
              <li
                key={key}
                className={`flex items-center gap-4 rounded-2xl border border-white/15 bg-white/10 p-4 shadow-2xl shadow-black/20 backdrop-blur-md ${className}`}
              >
                <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-brand-coral text-brand-ink">
                  <Icon className="size-6" />
                </span>
                <span className="flex flex-col">
                  <span className="font-semibold">{t(`features.${key}.title`)}</span>
                  <span className="line-clamp-2 text-sm text-white/70">
                    {t(`features.${key}.desc`)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 2. About */}
      <section
        id="about"
        className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-20 md:grid-cols-2 md:py-24"
      >
        <div className="flex flex-col gap-4">
          <Eyebrow />
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            {t("about.title")}
          </h2>
          <p className="text-muted-foreground">{t("about.body1")}</p>
          <p className="text-muted-foreground">{t("about.body2")}</p>
        </div>
        <ul className="grid gap-4">
          {stats.map((stat, i) => (
            <li
              key={stat.title}
              className="flex items-center gap-4 rounded-2xl border bg-card p-5 shadow-sm"
            >
              <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-brand-indigo/10 text-lg font-bold text-brand-indigo">
                {String(i + 1).padStart(2, "0")}
              </span>
              <div>
                <p className="text-lg font-semibold">{stat.title}</p>
                <p className="text-sm text-muted-foreground">{stat.desc}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* 3. Facilities and features */}
      <section id="features" className="bg-muted/60">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-4 py-20 md:py-24">
          <SectionTitle
            title={t("features.title")}
            subtitle={t("features.subtitle")}
          />
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {features.map(({ key, icon: Icon }) => (
              <li
                key={key}
                className="group flex flex-col gap-3 rounded-2xl border bg-card p-6 shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-brand-indigo/40 hover:shadow-lg hover:shadow-brand-indigo/10"
              >
                <span className="flex size-11 items-center justify-center rounded-xl bg-brand-indigo/10 text-brand-indigo transition-colors group-hover:bg-brand-indigo group-hover:text-white">
                  <Icon className="size-5" />
                </span>
                <h3 className="font-semibold">{t(`features.${key}.title`)}</h3>
                <p className="text-sm text-muted-foreground">
                  {t(`features.${key}.desc`)}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 4. How it works */}
      <section
        id="how-it-works"
        className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-4 py-20 md:py-24"
      >
        <SectionTitle title={t("how.title")} />
        <div className="grid gap-6 md:grid-cols-2">
          {(["users", "workers"] as const).map((group) => {
            const dark = group === "workers";
            return (
              <div
                key={group}
                className={
                  dark
                    ? "flex flex-col gap-6 rounded-3xl bg-brand-ink p-8 text-white shadow-xl"
                    : "flex flex-col gap-6 rounded-3xl border bg-card p-8 shadow-sm"
                }
              >
                <h3
                  className={`text-xl font-bold ${dark ? "text-brand-coral" : "text-brand-indigo"}`}
                >
                  {t(`how.${group}`)}
                </h3>
                <ol className="relative flex flex-col gap-6">
                  {steps[group].map((step, i) => (
                    <li key={step} className="flex gap-4">
                      <span
                        className={`flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                          dark ? "bg-brand-coral text-brand-ink" : "bg-brand-indigo text-white"
                        }`}
                      >
                        {i + 1}
                      </span>
                      <div>
                        <p className="font-semibold">{t(`how.${step}.title`)}</p>
                        <p className={`text-sm ${dark ? "text-white/65" : "text-muted-foreground"}`}>
                          {t(`how.${step}.desc`)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. Service categories (live from the API) */}
      <section id="categories" className="bg-muted/60">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-4 py-20 md:py-24">
          <SectionTitle
            title={t("categories.title")}
            subtitle={t("categories.subtitle")}
          />
          <CategoryGrid />
        </div>
      </section>

      {/* 5b. Top-rated workers (live from the API; hidden when there are none) */}
      <TopWorkers />

      {/* 6. Find and connect with local workers */}
      <section
        id="find-workers"
        className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-20 md:grid-cols-2 md:py-24"
      >
        <div className="flex flex-col gap-4">
          <Eyebrow />
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            {t("connect.title")}
          </h2>
          <p className="text-muted-foreground">{t("connect.body")}</p>
        </div>
        <ul className="grid gap-3">
          {connectPoints.map((point) => (
            <li
              key={point}
              className="flex items-start gap-3 rounded-xl border bg-card p-4 shadow-xs"
            >
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-brand-indigo" />
              <span>{t(`connect.${point}`)}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* 7. Get started */}
      <section className="mx-auto w-full max-w-6xl px-4 pb-20">
        <div className="relative overflow-hidden rounded-3xl bg-linear-to-r from-brand-indigo to-brand-ink-light px-8 py-12 text-white shadow-2xl shadow-brand-indigo/30 sm:px-12">
          <div className="pointer-events-none absolute -top-20 -right-10 size-72 rounded-full bg-brand-coral/30 blur-3xl" />
          <div className="relative flex flex-col items-start gap-6 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-col gap-2">
              <h2 className="text-2xl font-bold sm:text-3xl">{t("connect.ctaTitle")}</h2>
              <p className="text-white/80">{t("connect.ctaBody")}</p>
            </div>
            <HeroActions />
          </div>
        </div>
      </section>
    </>
  );
}

// Small coral bar above a left-aligned section heading.
function Eyebrow() {
  return <span className="h-1.5 w-12 rounded-full bg-brand-coral" />;
}

function SectionTitle({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <Eyebrow />
      <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h2>
      {subtitle && <p className="max-w-2xl text-muted-foreground">{subtitle}</p>}
    </div>
  );
}
