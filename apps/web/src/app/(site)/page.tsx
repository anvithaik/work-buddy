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
  const steps = {
    users: ["u1", "u2", "u3", "u4"],
    workers: ["w1", "w2", "w3", "w4"],
  } as const;
  const connectPoints = ["b1", "b2", "b3", "b4"] as const;

  return (
    <>
      {/* 1. Hero */}
      <section className="relative overflow-hidden bg-brand-navy text-white">
        {/* soft cyan glow in the background */}
        <div className="pointer-events-none absolute -top-40 right-0 size-[32rem] rounded-full bg-brand-cyan/20 blur-3xl" />
        <div className="relative mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-20 sm:py-28">
          <span className="w-fit rounded-full border border-brand-cyan/40 bg-brand-cyan/10 px-3 py-1 text-sm text-brand-cyan">
            {t("badge")}
          </span>
          <h1 className="max-w-3xl text-4xl leading-tight font-semibold sm:text-5xl">
            {t("title")}
          </h1>
          <p className="max-w-2xl text-lg text-white/75">{t("subtitle")}</p>
          <HomeSearch />
          <HeroActions />
          <ul className="flex flex-col gap-3 pt-4 text-white/80 sm:flex-row sm:gap-8">
            {points.map((point) => (
              <li key={point.text} className="flex items-center gap-2">
                <point.icon className="size-5 text-brand-cyan" />
                {point.text}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 2. About */}
      <section
        id="about"
        className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-16 md:grid-cols-2 md:py-20"
      >
        <div className="flex flex-col gap-4">
          <h2 className="text-3xl font-semibold text-brand-navy dark:text-white">
            {t("about.title")}
          </h2>
          <p className="text-muted-foreground">{t("about.body1")}</p>
          <p className="text-muted-foreground">{t("about.body2")}</p>
        </div>
        <ul className="flex flex-col gap-4">
          {stats.map((stat) => (
            <li
              key={stat.title}
              className="rounded-xl border-l-4 border-brand-cyan bg-card p-4 shadow-xs"
            >
              <p className="text-xl font-semibold text-brand-navy dark:text-white">
                {stat.title}
              </p>
              <p className="text-sm text-muted-foreground">{stat.desc}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* 3. Facilities and features */}
      <section id="features" className="bg-muted/50">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 py-16 md:py-20">
          <SectionTitle
            title={t("features.title")}
            subtitle={t("features.subtitle")}
          />
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {features.map(({ key, icon: Icon }) => (
              <li
                key={key}
                className="flex flex-col gap-3 rounded-xl border bg-card p-5 shadow-xs"
              >
                <span className="flex size-10 items-center justify-center rounded-lg bg-brand-navy text-brand-cyan">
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
        className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 py-16 md:py-20"
      >
        <SectionTitle title={t("how.title")} />
        <div className="grid gap-8 md:grid-cols-2">
          {(["users", "workers"] as const).map((group) => (
            <div
              key={group}
              className="flex flex-col gap-5 rounded-2xl border bg-card p-6 shadow-xs"
            >
              <h3 className="text-lg font-semibold text-brand-cyan-dark">
                {t(`how.${group}`)}
              </h3>
              <ol className="flex flex-col gap-5">
                {steps[group].map((step, i) => (
                  <li key={step} className="flex gap-4">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-navy text-sm font-semibold text-brand-cyan">
                      {i + 1}
                    </span>
                    <div>
                      <p className="font-medium">{t(`how.${step}.title`)}</p>
                      <p className="text-sm text-muted-foreground">
                        {t(`how.${step}.desc`)}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </section>

      {/* 5. Service categories (live from the API) */}
      <section id="categories" className="bg-muted/50">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 py-16 md:py-20">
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
        className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-16 md:grid-cols-2 md:py-20"
      >
        <div className="flex flex-col gap-4">
          <h2 className="text-3xl font-semibold text-brand-navy dark:text-white">
            {t("connect.title")}
          </h2>
          <p className="text-muted-foreground">{t("connect.body")}</p>
        </div>
        <ul className="flex flex-col gap-3">
          {connectPoints.map((point) => (
            <li key={point} className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-brand-cyan-dark" />
              <span>{t(`connect.${point}`)}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* 7. Get started */}
      <section className="bg-brand-navy text-white">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-start gap-6 px-4 py-14 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-2">
            <h2 className="text-2xl font-semibold">{t("connect.ctaTitle")}</h2>
            <p className="text-white/75">{t("connect.ctaBody")}</p>
          </div>
          <HeroActions />
        </div>
      </section>
    </>
  );
}

function SectionTitle({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="flex flex-col gap-2 text-center">
      <h2 className="text-3xl font-semibold text-brand-navy dark:text-white">
        {title}
      </h2>
      {subtitle && <p className="text-muted-foreground">{subtitle}</p>}
    </div>
  );
}
