"use client";

import { useState } from "react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { Ban, RotateCcw, Search } from "lucide-react";
import { toast } from "sonner";
import {
  ADMIN_LIMITS,
  type AccountStatus,
  type AdminUserKind,
} from "@workbuddy/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiError } from "@/lib/api";
import type { AdminUser } from "@/lib/review-types";
import { ListState, Pager, useAdminList } from "./admin-bits";

type KindFilter = AdminUserKind | "all";
type StatusFilter = AccountStatus | "all";

function errorText(err: unknown): string {
  return err instanceof ApiError
    ? (err.errors?.join("\n") ?? err.message)
    : String(err);
}

// /admin/users — find accounts, suspend (reason required) or activate them.
export function AdminUsers() {
  const t = useTranslations("adminUsers");
  const [kind, setKind] = useState<KindFilter>("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [typed, setTyped] = useState("");
  const [q, setQ] = useState("");
  const list = useAdminList<AdminUser>("/admin/users", {
    q: q || undefined,
    kind: kind === "all" ? undefined : kind,
    status: status === "all" ? undefined : status,
  });
  const { data } = list;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-10">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setQ(typed.trim());
        }}
      >
        <Input
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder={t("searchPlaceholder")}
          aria-label={t("searchPlaceholder")}
        />
        <Button type="submit" variant="outline">
          <Search />
          {t("search")}
        </Button>
      </form>

      <div className="flex flex-wrap gap-3">
        <Tabs value={kind} onValueChange={(v) => setKind(v as KindFilter)}>
          <TabsList>
            {(["all", "customer", "worker"] as const).map((k) => (
              <TabsTrigger key={k} value={k}>
                {t(`kind.${k}`)}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <Tabs
          value={status}
          onValueChange={(v) => setStatus(v as StatusFilter)}
        >
          <TabsList>
            {(["all", "active", "suspended"] as const).map((s) => (
              <TabsTrigger key={s} value={s}>
                {t(`status.${s}`)}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      <ListState
        failed={list.failed}
        loading={!data && !list.failed}
        empty={!!data && data.items.length === 0}
        onRetry={list.retry}
      />

      {data && data.items.length > 0 && (
        <>
          <ul className="flex flex-col gap-3">
            {data.items.map((u) => (
              <UserRow key={u._id} user={u} onChanged={list.reload} />
            ))}
          </ul>
          <Pager
            page={list.page}
            hasMore={data.hasMore}
            total={data.total}
            onPage={list.setPage}
          />
        </>
      )}
    </div>
  );
}

function UserRow({
  user,
  onChanged,
}: {
  user: AdminUser;
  onChanged: () => void;
}) {
  const t = useTranslations("adminUsers");
  const tCommon = useTranslations("common");
  const format = useFormatter();
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const suspended = user.status === "suspended";
  const reasonOk = reason.trim().length >= ADMIN_LIMITS.reasonMin;

  async function suspend() {
    setBusy(true);
    try {
      await api.patch(`/admin/users/${user._id}/suspend`, {
        reason: reason.trim(),
      });
      toast.success(t("suspendedToast", { name: user.name }));
      setAsking(false);
      setReason("");
      onChanged();
    } catch (err) {
      console.error("[admin] Suspend failed:", err);
      toast.error(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function activate() {
    setBusy(true);
    try {
      await api.patch(`/admin/users/${user._id}/activate`);
      toast.success(t("activatedToast", { name: user.name }));
      onChanged();
    } catch (err) {
      console.error("[admin] Activate failed:", err);
      toast.error(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="flex flex-col gap-3 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{user.name}</span>
            {user.roles.includes("worker") ? (
              <Badge variant="outline">{t("kind.worker")}</Badge>
            ) : (
              <Badge variant="outline">{t("kind.customer")}</Badge>
            )}
            <Badge variant={suspended ? "destructive" : "secondary"}>
              {t(`status.${user.status}`)}
            </Badge>
          </div>
          <span className="text-sm break-all text-muted-foreground">
            {user.email}
            {user.phone && ` · ${user.phone}`}
          </span>
          <span className="text-xs text-muted-foreground">
            {t("joined", {
              date: format.dateTime(new Date(user.createdAt), {
                dateStyle: "medium",
              }),
            })}
          </span>
          {user.workerId && (
            <Link
              href={`/workers/${user.workerId}`}
              className="text-sm text-brand-cyan-dark underline"
            >
              {t("viewProfile")}
            </Link>
          )}
          {suspended && user.suspendedReason && (
            <p className="text-sm">
              <span className="font-medium">{t("reason")}:</span>{" "}
              {user.suspendedReason}
            </p>
          )}
        </div>
        {suspended ? (
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => void activate()}
          >
            <RotateCcw />
            {t("activate")}
          </Button>
        ) : (
          !asking && (
            <Button
              variant="outline"
              className="text-destructive"
              onClick={() => setAsking(true)}
            >
              <Ban />
              {t("suspend")}
            </Button>
          )
        )}
      </div>

      {asking && !suspended && (
        <div className="flex flex-col gap-2 rounded-lg border p-3">
          <label htmlFor={`reason-${user._id}`} className="text-sm font-medium">
            {t("suspendReason")}
          </label>
          <Textarea
            id={`reason-${user._id}`}
            rows={2}
            value={reason}
            maxLength={ADMIN_LIMITS.reasonMax}
            onChange={(e) => setReason(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">{t("suspendNote")}</p>
          <div className="flex gap-2">
            <Button
              variant="destructive"
              disabled={!reasonOk || busy}
              onClick={() => void suspend()}
            >
              {busy ? t("working") : t("confirmSuspend")}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setAsking(false);
                setReason("");
              }}
            >
              {tCommon("cancel")}
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}
