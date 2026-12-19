"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Eye, EyeOff, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import {
  CATEGORY_ICONS,
  categoryInputSchema,
  type CategoryIconName,
  type CategoryInput,
} from "@workbuddy/shared";
import { CategoryIcon } from "@/components/category-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, ApiError } from "@/lib/api";
import type { AdminCategory } from "@/lib/review-types";
import { cn } from "@/lib/utils";
import { ListState } from "./admin-bits";

function errorText(err: unknown): string {
  return err instanceof ApiError
    ? (err.errors?.join("\n") ?? err.message)
    : String(err);
}

// /admin/categories — add, edit, hide/show. No delete (your decision):
// a hidden category can't be chosen any more, but old workers and requests keep it.
export function AdminCategories() {
  const t = useTranslations("adminCategories");
  const [items, setItems] = useState<AdminCategory[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const [editing, setEditing] = useState<string | "new" | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .get<AdminCategory[]>("/admin/categories")
      .then(({ data }) => {
        if (cancelled) return;
        setItems(data);
        setFailed(false);
      })
      .catch((err: unknown) => {
        console.error("[admin] Could not load categories:", err);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [reload]);

  const refresh = () => setReload((n) => n + 1);

  async function toggle(c: AdminCategory) {
    try {
      await api.patch(`/admin/categories/${c._id}`, { active: !c.active });
      toast.success(c.active ? t("hiddenToast") : t("shownToast"));
      refresh();
    } catch (err) {
      console.error("[admin] Hide/show failed:", err);
      toast.error(errorText(err));
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{t("title")}</h1>
        {editing !== "new" && (
          <Button
            className="bg-brand-indigo text-white shadow-sm shadow-brand-indigo/25 hover:bg-brand-indigo/90"
            onClick={() => setEditing("new")}
          >
            <Plus />
            {t("add")}
          </Button>
        )}
      </div>
      <p className="text-sm text-muted-foreground">{t("noDeleteNote")}</p>

      {editing === "new" && (
        <CategoryForm
          onDone={(saved) => {
            setEditing(null);
            if (saved) refresh();
          }}
        />
      )}

      <ListState
        failed={failed}
        loading={!items && !failed}
        empty={!!items && items.length === 0}
        onRetry={() => {
          setFailed(false);
          refresh();
        }}
      />

      {items && items.length > 0 && (
        <ul className="flex flex-col gap-3">
          {items.map((c) =>
            editing === c._id ? (
              <li key={c._id}>
                <CategoryForm
                  category={c}
                  onDone={(saved) => {
                    setEditing(null);
                    if (saved) refresh();
                  }}
                />
              </li>
            ) : (
              <li
                key={c._id}
                className={cn(
                  "flex flex-wrap items-center gap-3 rounded-xl border bg-card p-4",
                  !c.active && "opacity-60",
                )}
              >
                <span className="flex size-10 items-center justify-center rounded-lg bg-brand-indigo/10 text-brand-indigo">
                  <CategoryIcon name={c.icon} className="size-5" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="font-medium">
                    {c.name.en} · {c.name.ml}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {c.slug} · {t("orderValue", { order: c.order })}
                  </span>
                </div>
                {!c.active && (
                  <Badge variant="secondary">{t("hiddenBadge")}</Badge>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setEditing(c._id)}
                >
                  <Pencil />
                  {t("edit")}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void toggle(c)}
                >
                  {c.active ? <EyeOff /> : <Eye />}
                  {c.active ? t("hide") : t("show")}
                </Button>
              </li>
            ),
          )}
        </ul>
      )}
    </div>
  );
}

// Add (no `category`) or edit one category. Checked with the same schema the API uses.
function CategoryForm({
  category,
  onDone,
}: {
  category?: AdminCategory;
  onDone: (saved: boolean) => void;
}) {
  const t = useTranslations("adminCategories");
  const tCommon = useTranslations("common");
  const [nameEn, setNameEn] = useState(category?.name.en ?? "");
  const [nameMl, setNameMl] = useState(category?.name.ml ?? "");
  const [icon, setIcon] = useState<string>(category?.icon ?? "");
  const [order, setOrder] = useState(String(category?.order ?? 50));
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  async function save() {
    const parsed = categoryInputSchema.safeParse({
      nameEn,
      nameMl,
      icon,
      order,
    });
    if (!parsed.success) {
      setErrors(
        parsed.error.issues.map(
          (i) => `${t(`fields.${String(i.path[0])}`)}: ${i.message}`,
        ),
      );
      return;
    }
    setErrors([]);
    setBusy(true);
    const body: CategoryInput = parsed.data;
    try {
      if (category) await api.patch(`/admin/categories/${category._id}`, body);
      else await api.post("/admin/categories", body);
      toast.success(category ? t("savedToast") : t("addedToast"));
      onDone(true);
    } catch (err) {
      console.error("[admin] Save category failed:", err);
      toast.error(errorText(err));
      setBusy(false);
    }
  }

  return (
    <Card className="border-brand-coral/60">
      <CardHeader>
        <CardTitle>{category ? t("editTitle") : t("addTitle")}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="cat-en">{t("fields.nameEn")}</Label>
            <Input
              id="cat-en"
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="cat-ml">{t("fields.nameMl")}</Label>
            <Input
              id="cat-ml"
              value={nameMl}
              onChange={(e) => setNameMl(e.target.value)}
            />
          </div>
        </div>
        {!category && (
          <p className="text-xs text-muted-foreground">{t("slugNote")}</p>
        )}

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">{t("fields.icon")}</span>
          <div
            role="radiogroup"
            aria-label={t("fields.icon")}
            className="flex flex-wrap gap-2"
          >
            {CATEGORY_ICONS.map((name: CategoryIconName) => (
              <button
                key={name}
                type="button"
                role="radio"
                aria-checked={icon === name}
                aria-label={name}
                title={name}
                onClick={() => setIcon(name)}
                className={cn(
                  "flex size-10 items-center justify-center rounded-lg border transition-colors",
                  icon === name
                    ? "border-brand-indigo bg-brand-indigo text-white"
                    : "hover:border-brand-indigo/40",
                )}
              >
                <CategoryIcon name={name} className="size-5" />
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1.5 sm:w-48">
          <Label htmlFor="cat-order">{t("fields.order")}</Label>
          <Input
            id="cat-order"
            type="number"
            min={0}
            max={1000}
            value={order}
            onChange={(e) => setOrder(e.target.value)}
          />
          <span className="text-xs text-muted-foreground">
            {t("orderHelp")}
          </span>
        </div>

        {errors.length > 0 && (
          <ul className="list-disc pl-5 text-sm text-destructive">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}

        <div className="flex gap-2">
          <Button
            className="bg-brand-indigo text-white shadow-sm shadow-brand-indigo/25 hover:bg-brand-indigo/90"
            disabled={busy}
            onClick={() => void save()}
          >
            {busy ? t("saving") : t("save")}
          </Button>
          <Button variant="ghost" onClick={() => onDone(false)}>
            {tCommon("cancel")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
