"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import type { Role } from "@workbuddy/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/providers/auth-provider";
import { afterLoginPath, homePath, safeNextPath, type AppUser } from "@/lib/types";
import { PageLoader } from "./page-loader";

// Where to send a logged-in user who opened a page they don't have the role for.
function redirectFor(user: AppUser, role: Role): string {
  // A user who opens /worker but is not an approved worker → the worker application page.
  if (role === "worker" && user.roles.includes("customer")) return "/become-worker";
  return homePath(user);
}

// <RequireRole role="worker"> … </RequireRole>  (or role={["customer", "admin"]})
// Shows the page only to a logged-in user who HAS that role — or any of the roles
// in a list (an account can have several: ["customer","worker"]); sends everyone
// else to the right place.
// (The backend checks roles too — this is for a good UI.)
export function RequireRole({ role, children }: { role: Role | Role[]; children: ReactNode }) {
  const { status, user, error, refresh } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const t = useTranslations("common");
  const wanted = Array.isArray(role) ? role : [role];
  const allowed = status === "ready" && !!user && wanted.some((r) => user.roles.includes(r));
  const mainRole = wanted[0]; // a string, so the effect below doesn't re-run on every render

  useEffect(() => {
    if (status === "signed-out") router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    else if (status === "unverified") router.replace("/verify-email");
    else if (status === "needs-profile") router.replace("/complete-profile");
    else if (status === "ready" && user && !allowed) router.replace(redirectFor(user, mainRole));
  }, [status, user, mainRole, allowed, router, pathname]);

  if (status === "error") {
    return (
      <div className="mx-auto w-full max-w-md px-4 py-16">
        <Alert variant="destructive">
          <AlertTitle>{error}</AlertTitle>
          <AlertDescription>
            <Button variant="outline" size="sm" className="mt-2" onClick={() => void refresh()}>
              {t("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  if (!allowed) return <PageLoader />;
  return children;
}

// For login/register pages: a user who is already logged in is sent onwards.
export function GuestOnly({ children }: { children: ReactNode }) {
  const { status, user } = useAuth();
  const router = useRouter();
  const next = safeNextPath(useSearchParams().get("next"));

  useEffect(() => {
    if (status === "ready" && user) router.replace(afterLoginPath(user, next));
    else if (status === "unverified") router.replace("/verify-email");
    else if (status === "needs-profile") router.replace("/complete-profile");
  }, [status, user, next, router]);

  if (status === "loading" || status === "ready") return <PageLoader />;
  return children;
}
