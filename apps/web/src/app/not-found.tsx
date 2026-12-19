import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Home, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Footer } from "@/components/site/footer";
import { Navbar } from "@/components/site/navbar";

export async function generateMetadata() {
  const t = await getTranslations("notFound");
  return { title: t("title") };
}

// 404 page: a wrong address, or a worker that doesn't exist / isn't approved
// (notFound() in /workers/[id]). Shown with the normal navbar + footer, in EN/ML.
export default async function NotFound() {
  const t = await getTranslations("notFound");
  const tCommon = await getTranslations("common");
  const tNav = await getTranslations("nav");

  return (
    <>
      <Navbar />
      <main className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-24 text-center">
        <p className="bg-linear-to-br from-brand-indigo to-brand-coral bg-clip-text text-7xl font-extrabold tracking-tight text-transparent sm:text-8xl">
          404
        </p>
        <div className="flex max-w-md flex-col gap-2">
          <h1 className="text-2xl font-semibold text-brand-ink dark:text-foreground">{t("title")}</h1>
          <p className="text-muted-foreground">{t("body")}</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button
            asChild
            className="bg-brand-indigo text-white shadow-sm shadow-brand-indigo/25 hover:bg-brand-indigo/90"
          >
            <Link href="/">
              <Home />
              {tCommon("backHome")}
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/workers">
              <Search />
              {tNav("findWorkers")}
            </Link>
          </Button>
        </div>
      </main>
      <Footer />
    </>
  );
}
