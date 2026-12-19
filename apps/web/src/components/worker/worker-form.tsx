"use client";

import { useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import {
  INDIAN_MOBILE_REGEX,
  KERALA_DISTRICTS,
  KERALA_PINCODE_REGEX,
  OTHER_CATEGORY_SLUG,
  uploadedImageSchema,
  WORKER_LIMITS as L,
  type WorkerApplicationInput,
} from "@workbuddy/shared";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { TextField } from "@/components/forms/text-field";
import { PageLoader } from "@/components/auth/page-loader";
import { api, ApiError } from "@/lib/api";
import { useCategories } from "@/lib/use-categories";
import type { WorkerApplication } from "@/lib/worker-types";
import { useAuth } from "@/providers/auth-provider";
import { PortfolioUpload, ProfilePhotoUpload } from "./image-upload";

// "House wiring, Inverter repair" → ["House wiring", "Inverter repair"]
const splitSkills = (text: string) =>
  text
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

// The form's own schema: same RULES as the API's workerApplicationSchema (shared
// limits), but with translated messages and form-friendly types (text inputs give strings).
function useWorkerFormSchema() {
  const t = useTranslations("worker.validation");
  const tCommon = useTranslations("validation"); // shared phone message
  return useMemo(
    () =>
      z.object({
        categoryIds: z
          .array(z.string())
          .min(L.categoriesMin, t("categoriesMin"))
          .max(L.categoriesMax, t("categoriesMax", { max: L.categoriesMax })),
        // Required only when "Other" is ticked — checked in onSubmit (needs the category list).
        otherService: z
          .string()
          .trim()
          .max(
            L.otherServiceMax,
            t("otherService", {
              min: L.otherServiceMin,
              max: L.otherServiceMax,
            }),
          ),
        skillsText: z.string().refine(
          (text) => {
            const skills = splitSkills(text);
            return (
              skills.length <= L.skillsMax &&
              skills.every(
                (s) => s.length >= L.skillMin && s.length <= L.skillMax,
              )
            );
          },
          t("skills", { max: L.skillsMax, min: L.skillMin, len: L.skillMax }),
        ),
        experienceYears: z
          .string()
          .trim()
          .refine(
            (v) => /^\d{1,2}$/.test(v) && Number(v) <= L.experienceMax,
            t("experience", { max: L.experienceMax }),
          ),
        district: z.string().min(1, t("district")),
        pincode: z.string().trim().regex(KERALA_PINCODE_REGEX, t("pincode")),
        contactPhone: z
          .string()
          .trim()
          .regex(INDIAN_MOBILE_REGEX, tCommon("phone")),
        description: z
          .string()
          .trim()
          .min(L.descriptionMin, t("descriptionMin", { min: L.descriptionMin }))
          .max(
            L.descriptionMax,
            t("descriptionMax", { max: L.descriptionMax }),
          ),
        profilePhoto: uploadedImageSchema
          .nullable()
          .refine((v) => v !== null, t("profilePhoto")),
        portfolio: z
          .array(uploadedImageSchema)
          .max(L.portfolioMax, t("portfolioMax", { max: L.portfolioMax })),
      }),
    [t, tCommon],
  );
}
// Input = what the fields hold (photo may still be empty); Output = after validation.
type FormInput = z.input<ReturnType<typeof useWorkerFormSchema>>;
type FormOutput = z.output<ReturnType<typeof useWorkerFormSchema>>;

// Worker Registration Form ("Switch to Worker" → here).
// `previous` = a rejected application → the form starts filled in, for fixing + resubmitting.
export function WorkerForm({
  previous,
  onSubmitted,
  onCancel,
}: {
  previous?: WorkerApplication;
  onSubmitted: (application: WorkerApplication) => void;
  onCancel?: () => void;
}) {
  const t = useTranslations("worker.form");
  const tValidation = useTranslations("worker.validation");
  const locale = useLocale();
  const { user } = useAuth();
  const { categories, failed } = useCategories();
  const schema = useWorkerFormSchema();

  const form = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(schema),
    defaultValues: {
      categoryIds: previous?.categories.map((c) => c._id) ?? [],
      otherService: previous?.otherService ?? "",
      skillsText: previous?.skills.join(", ") ?? "",
      experienceYears: previous ? String(previous.experienceYears) : "",
      district: previous?.district ?? "",
      pincode: previous?.pincode ?? "",
      contactPhone: previous?.contactPhone ?? user?.phone ?? "",
      description: previous?.description ?? "",
      profilePhoto: previous?.profilePhoto ?? null,
      portfolio: previous?.portfolio ?? [],
    },
  });

  // The "Other" category (its id comes from the database).
  const otherId = categories?.find((c) => c.slug === OTHER_CATEGORY_SLUG)?._id;

  async function onSubmit(values: FormOutput) {
    const picksOther = !!otherId && values.categoryIds.includes(otherId);
    if (picksOther && values.otherService.length < L.otherServiceMin) {
      form.setError("otherService", {
        message: tValidation("otherService", {
          min: L.otherServiceMin,
          max: L.otherServiceMax,
        }),
      });
      form.setFocus("otherService");
      return;
    }
    const body: WorkerApplicationInput = {
      categoryIds: values.categoryIds,
      otherService: picksOther ? values.otherService : undefined,
      skills: splitSkills(values.skillsText),
      experienceYears: Number(values.experienceYears),
      district: values.district,
      pincode: values.pincode,
      contactPhone: values.contactPhone,
      description: values.description,
      profilePhoto: values.profilePhoto, // the schema guarantees it is uploaded
      portfolio: values.portfolio,
    };
    try {
      const { data } = await api.post<WorkerApplication>(
        "/workers/me/application",
        body,
      );
      toast.success(t("submitted"));
      onSubmitted(data);
    } catch (err) {
      console.error("[worker-form] Submit failed:", err);
      const message =
        err instanceof ApiError
          ? (err.errors?.join("\n") ?? err.message)
          : String(err);
      toast.error(message);
    }
  }

  if (failed) {
    return (
      <Alert variant="destructive">
        <AlertDescription>{t("categoriesError")}</AlertDescription>
      </Alert>
    );
  }
  if (!categories) return <PageLoader />;

  const submitting = form.formState.isSubmitting;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">{t("title")}</CardTitle>
        <CardDescription>{t("subtitle")}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <FieldGroup>
            {/* Profile photo (required) */}
            <Controller
              control={form.control}
              name="profilePhoto"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel>{t("profilePhoto")}</FieldLabel>
                  <ProfilePhotoUpload
                    value={field.value}
                    onChange={field.onChange}
                    invalid={fieldState.invalid}
                  />
                  <FieldDescription>{t("profilePhotoHint")}</FieldDescription>
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />

            {/* Categories: 1–3 checkboxes */}
            <Controller
              control={form.control}
              name="categoryIds"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel>{t("categories")}</FieldLabel>
                  <FieldDescription>{t("categoriesHint")}</FieldDescription>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {categories.map((category) => {
                      const checked = field.value.includes(category._id);
                      const full =
                        !checked && field.value.length >= L.categoriesMax;
                      return (
                        <label
                          key={category._id}
                          className={`flex items-center gap-2 rounded-lg border p-3 text-sm ${checked ? "border-brand-indigo bg-brand-indigo/10" : ""} ${full ? "opacity-50" : "cursor-pointer"}`}
                        >
                          <Checkbox
                            checked={checked}
                            disabled={full}
                            onCheckedChange={(on) =>
                              field.onChange(
                                on
                                  ? [...field.value, category._id]
                                  : field.value.filter(
                                      (id) => id !== category._id,
                                    ),
                              )
                            }
                          />
                          {locale === "ml"
                            ? category.name.ml
                            : category.name.en}
                        </label>
                      );
                    })}
                  </div>
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                  {/* "Other" ticked → ask which service */}
                  {otherId && field.value.includes(otherId) && (
                    <TextField
                      control={form.control}
                      name="otherService"
                      label={t("otherService")}
                      description={t("otherServiceHint")}
                    />
                  )}
                </Field>
              )}
            />

            <TextField
              control={form.control}
              name="skillsText"
              label={t("skills")}
              description={t("skillsHint")}
            />

            <div className="grid gap-6 sm:grid-cols-2">
              <TextField
                control={form.control}
                name="experienceYears"
                label={t("experience")}
                inputMode="numeric"
              />
              {/* District dropdown (14 districts, EN/ML names) */}
              <Controller
                control={form.control}
                name="district"
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="district">{t("district")}</FieldLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger
                        id="district"
                        className="w-full"
                        aria-invalid={fieldState.invalid}
                      >
                        <SelectValue placeholder={t("districtPlaceholder")} />
                      </SelectTrigger>
                      <SelectContent>
                        {KERALA_DISTRICTS.map((d) => (
                          <SelectItem key={d.value} value={d.value}>
                            {locale === "ml" ? d.ml : d.en}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />
              <TextField
                control={form.control}
                name="pincode"
                label={t("pincode")}
                inputMode="numeric"
              />
              <TextField
                control={form.control}
                name="contactPhone"
                label={t("contactPhone")}
                type="tel"
                inputMode="tel"
                description={t("contactPhoneHint")}
              />
            </div>

            <Controller
              control={form.control}
              name="description"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="description">
                    {t("description")}
                  </FieldLabel>
                  <Textarea
                    {...field}
                    id="description"
                    rows={5}
                    aria-invalid={fieldState.invalid}
                  />
                  <FieldDescription>
                    {t("descriptionHint")} ({field.value.trim().length}/
                    {L.descriptionMax})
                  </FieldDescription>
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />

            {/* Work photos (optional, up to 10) */}
            <Controller
              control={form.control}
              name="portfolio"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel>{t("portfolio")}</FieldLabel>
                  <FieldDescription>
                    {t("portfolioHint", { max: L.portfolioMax })}
                  </FieldDescription>
                  <PortfolioUpload
                    value={field.value}
                    onChange={field.onChange}
                    max={L.portfolioMax}
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />

            <div className="flex flex-col gap-3 sm:flex-row">
              <Button type="submit" className="h-10" disabled={submitting}>
                {submitting ? <Loader2 className="animate-spin" /> : <Send />}
                {previous ? t("resubmit") : t("submit")}
              </Button>
              {onCancel && (
                <Button
                  type="button"
                  variant="ghost"
                  className="h-10"
                  onClick={onCancel}
                  disabled={submitting}
                >
                  {t("cancel")}
                </Button>
              )}
            </div>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
