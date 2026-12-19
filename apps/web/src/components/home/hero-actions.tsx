"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/providers/auth-provider";
import { homePath } from "@/lib/types";

// Home page buttons (used on the navy hero and the final call-to-action band).
// Logged out → "Get started" + "Log in". Logged in → "Go to my dashboard"
// (the admin sees "Open admin panel"; both go to homePath → /dashboard or /admin).
export function HeroActions() {
  const t = useTranslations("home");
  const { status, user } = useAuth();

  if (status === "ready" && user) {
    return (
      <Button asChild size="lg" className="h-11 w-fit bg-brand-coral px-6 text-brand-ink hover:bg-brand-coral/85">
        <Link href={homePath(user)}>
          {user.roles.includes("admin") ? t("goAdmin") : t("goDashboard")}
          <ArrowRight />
        </Link>
      </Button>
    );
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <Button asChild size="lg" className="h-11 bg-brand-coral px-6 text-brand-ink hover:bg-brand-coral/85">
        <Link href="/register">
          {t("getStarted")}
          <ArrowRight />
        </Link>
      </Button>
      <Button
        asChild
        size="lg"
        variant="outline"
        className="h-11 border-white/30 bg-transparent px-6 text-white hover:bg-white/10 hover:text-white"
      >
        <Link href="/login">{t("login")}</Link>
      </Button>
    </div>
  );
}
