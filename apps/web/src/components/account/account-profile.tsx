"use client";

import { useLocale, useTranslations } from "next-intl";
import { CalendarDays, Mail, Phone, ShieldCheck, UserRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { UserAvatar } from "@/components/site/user-avatar";
import { useAuth } from "@/providers/auth-provider";

// /account — name, email, mobile, account type and "member since" of the
// logged-in user (admin, customer or worker). View only.
export function AccountProfile() {
  const t = useTranslations("account");
  const tRoles = useTranslations("dashboard.roles");
  const locale = useLocale();
  const { user } = useAuth();
  if (!user) return null; // the layout's RequireRole guarantees a user

  const memberSince = new Intl.DateTimeFormat(locale === "ml" ? "ml-IN" : "en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date(user.createdAt));

  const rows = [
    { icon: UserRound, label: t("name"), value: user.name },
    { icon: Mail, label: t("email"), value: user.email },
    { icon: Phone, label: t("phone"), value: user.phone ?? t("notProvided"), muted: !user.phone },
    { icon: CalendarDays, label: t("memberSince"), value: memberSince },
  ];

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-semibold text-brand-ink">{t("title")}</h1>

      {/* Header: photo/initials, name, account type */}
      <div className="relative flex items-center gap-4 overflow-hidden rounded-3xl bg-linear-to-br from-brand-ink via-brand-ink-light to-brand-indigo p-6 text-white shadow-lg shadow-brand-indigo/20">
        <div className="pointer-events-none absolute -top-16 -right-10 size-56 rounded-full bg-brand-coral/25 blur-3xl" />
        <UserAvatar user={user} className="relative size-16 text-xl ring-4 ring-white/20" />
        <div className="relative flex min-w-0 flex-col gap-2">
          <p className="truncate text-xl font-bold">{user.name}</p>
          <div className="flex flex-wrap gap-1.5">
            {user.roles.map((r) => (
              <Badge key={r} className="bg-brand-coral text-brand-ink">
                {r === "admin" && <ShieldCheck />}
                {tRoles(r)}
              </Badge>
            ))}
          </div>
        </div>
      </div>

      <Card>
        <CardContent>
          <dl className="flex flex-col divide-y">
            {rows.map(({ icon: Icon, label, value, muted }) => (
              <div key={label} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                <Icon className="mt-0.5 size-4.5 shrink-0 text-brand-indigo" />
                <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:gap-4">
                  <dt className="text-sm text-muted-foreground sm:w-36 sm:shrink-0">{label}</dt>
                  <dd className={muted ? "text-muted-foreground" : "font-medium break-all"}>{value}</dd>
                </div>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}
