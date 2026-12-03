"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { Clock, HardHat, Loader2, XCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PageLoader } from "@/components/auth/page-loader";
import { WorkerDetails } from "@/components/worker/worker-details";
import { WorkerForm } from "@/components/worker/worker-form";
import { api } from "@/lib/api";
import type { WorkerApplication } from "@/lib/worker-types";
import { useAuth } from "@/providers/auth-provider";

type Load =
  | { state: "loading" }
  | { state: "error" }
  | { state: "done"; application: WorkerApplication | null };

// "Switch to Worker" opens this page. What it shows depends on the application:
//   none      → intro + Worker Registration Form
//   pending   → "under review" + the submitted details
//   rejected  → the admin's reason + "Edit and resubmit" (form filled in)
//   approved  → reload the account (it now has the "worker" role) → worker side
export function BecomeWorker() {
  const t = useTranslations("becomeWorker");
  const tStatus = useTranslations("worker.status");
  const tCommon = useTranslations("common");
  const format = useFormatter();
  const router = useRouter();
  const { user, refresh } = useAuth();
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [editing, setEditing] = useState(false);
  const isWorker = !!user?.roles.includes("worker");

  const [reloadKey, setReloadKey] = useState(0); // "Try again" bumps this → loads again

  // Approved worker already → straight to the worker side. Otherwise load the application.
  useEffect(() => {
    if (isWorker) {
      router.replace("/worker");
      return;
    }
    let cancelled = false;
    api
      .get<{ application: WorkerApplication | null }>("/workers/me/application")
      .then(
        ({ data }) =>
          !cancelled &&
          setLoad({ state: "done", application: data.application }),
      )
      .catch((err: unknown) => {
        console.error("[become-worker] Could not load the application:", err);
        if (!cancelled) setLoad({ state: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [isWorker, router, reloadKey]);

  const application = load.state === "done" ? load.application : null;
  const approved = application?.verificationStatus === "approved";

  // Approved since the user logged in → reload the account to get the "worker" role.
  // (When it arrives, the effect above opens /worker.)
  useEffect(() => {
    if (approved) void refresh();
  }, [approved, refresh]);

  if (load.state === "loading" || isWorker) return <PageLoader />;

  if (load.state === "error") {
    return (
      <Shell>
        <Alert variant="destructive">
          <AlertTitle>{tStatus("loadError")}</AlertTitle>
          <AlertDescription>
            <Button
              variant="outline"
              size="sm"
              className="mt-2"
              onClick={() => {
                setLoad({ state: "loading" });
                setReloadKey((n) => n + 1);
              }}
            >
              {tCommon("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      </Shell>
    );
  }

  const onSubmitted = (submitted: WorkerApplication) => {
    setEditing(false);
    setLoad({ state: "done", application: submitted });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (approved) {
    return (
      <Shell>
        <Alert>
          <Loader2 className="animate-spin" />
          <AlertDescription>{tStatus("approvedOpening")}</AlertDescription>
        </Alert>
      </Shell>
    );
  }

  // Never applied → intro + empty form.
  if (!application) {
    return (
      <Shell>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl">
              <HardHat className="text-brand-cyan-dark" />
              {t("title")}
            </CardTitle>
            <CardDescription>{t("body")}</CardDescription>
          </CardHeader>
        </Card>
        <WorkerForm onSubmitted={onSubmitted} />
      </Shell>
    );
  }

  // Rejected, and the user pressed "Edit and resubmit" → the form, filled in.
  if (application.verificationStatus === "rejected" && editing) {
    return (
      <Shell>
        <WorkerForm
          previous={application}
          onSubmitted={onSubmitted}
          onCancel={() => setEditing(false)}
        />
      </Shell>
    );
  }

  return (
    <Shell>
      {application.verificationStatus === "pending" ? (
        <Alert className="border-brand-cyan/60">
          <Clock className="text-brand-cyan-dark" />
          <AlertTitle>{tStatus("pendingTitle")}</AlertTitle>
          <AlertDescription>
            <p>{tStatus("pendingBody")}</p>
            <p className="text-xs">
              {tStatus("submittedOn", {
                date: format.dateTime(new Date(application.submittedAt), {
                  dateStyle: "medium",
                }),
              })}
            </p>
          </AlertDescription>
        </Alert>
      ) : (
        <Alert variant="destructive">
          <XCircle />
          <AlertTitle>{tStatus("rejectedTitle")}</AlertTitle>
          <AlertDescription>
            <p>{tStatus("rejectedBody")}</p>
            <p className="font-medium text-foreground">
              {application.rejectionReason}
            </p>
            <Button size="sm" className="mt-2" onClick={() => setEditing(true)}>
              {tStatus("fixAndResubmit")}
            </Button>
          </AlertDescription>
        </Alert>
      )}
      <Card>
        <CardContent>
          <WorkerDetails application={application} />
        </CardContent>
      </Card>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      {children}
    </div>
  );
}
