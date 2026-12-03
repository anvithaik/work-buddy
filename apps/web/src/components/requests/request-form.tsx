"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, CircleAlert, Send } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import {
  addDays,
  INDIAN_MOBILE_REGEX,
  istToday,
  KERALA_DISTRICTS,
  KERALA_PINCODE_REGEX,
  REQUEST_LIMITS as L,
} from "@workbuddy/shared";
import { TextField } from "@/components/forms/text-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldDescription,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { categoryLabel } from "@/components/worker/worker-details";
import { api, ApiError } from "@/lib/api";
import type { ServiceRequest, Slot } from "@/lib/request-types";
import { formatDate, formatTimeRange } from "@/lib/schedule-format";
import type { PublicWorker } from "@/lib/worker-types";
import { useAuth } from "@/providers/auth-provider";
import { useFavorites } from "@/providers/favorites-provider";
import { groupByDate } from "./worker-booking";

// Same rules as the API's createRequestSchema, with translated messages and
// form-friendly fields ("when": a slot or a preferred date).
function useRequestFormSchema() {
  const t = useTranslations("booking.validation");
  const tCommon = useTranslations("validation");
  return useMemo(
    () =>
      z
        .object({
          categoryId: z.string().min(1, t("category")),
          description: z
            .string()
            .trim()
            .min(
              L.descriptionMin,
              t("descriptionMin", { min: L.descriptionMin }),
            )
            .max(
              L.descriptionMax,
              t("descriptionMax", { max: L.descriptionMax }),
            ),
          address: z
            .string()
            .trim()
            .min(L.addressMin, t("addressMin", { min: L.addressMin }))
            .max(L.addressMax, t("addressMax", { max: L.addressMax })),
          district: z.string().min(1, t("district")),
          pincode: z.string().trim().regex(KERALA_PINCODE_REGEX, t("pincode")),
          phone: z.string().trim().regex(INDIAN_MOBILE_REGEX, tCommon("phone")),
          when: z.enum(["slot", "date"]),
          slotId: z.string(),
          preferredDate: z.string(),
          preferredTime: z.string(),
        })
        .superRefine((v, ctx) => {
          if (v.when === "slot" && !v.slotId) {
            ctx.addIssue({
              code: "custom",
              path: ["slotId"],
              message: t("slot"),
            });
          }
          if (v.when === "date") {
            const today = istToday();
            const last = addDays(today, L.daysAhead);
            if (
              !v.preferredDate ||
              v.preferredDate < today ||
              v.preferredDate > last
            ) {
              ctx.addIssue({
                code: "custom",
                path: ["preferredDate"],
                message: t("date", { days: L.daysAhead }),
              });
            }
          }
        }),
    [t, tCommon],
  );
}
type FormValues = z.infer<ReturnType<typeof useRequestFormSchema>>;

// Values suggested by the AI Assistant (all optional, all still validated).
export interface RequestPrefill {
  categoryId?: string;
  slotId?: string;
  date?: string; // YYYY-MM-DD
  time?: string; // HH:mm
  district?: string;
  pincode?: string;
  note?: string;
}

export function RequestForm({
  worker,
  prefill = {},
}: {
  worker: PublicWorker;
  prefill?: RequestPrefill;
}) {
  const t = useTranslations("booking");
  const tForm = useTranslations("worker.form");
  const locale = useLocale();
  const router = useRouter();
  const { user } = useAuth();
  const { isOwn } = useFavorites();
  const schema = useRequestFormSchema();
  const [slots, setSlots] = useState<Slot[] | null>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      categoryId:
        worker.categories.length === 1
          ? worker.categories[0]._id
          : worker.categories.some((c) => c._id === prefill.categoryId)
            ? (prefill.categoryId ?? "")
            : "",
      description: (prefill.note ?? "").slice(0, L.descriptionMax),
      address: "",
      district: KERALA_DISTRICTS.some((d) => d.value === prefill.district)
        ? (prefill.district ?? "")
        : "",
      pincode: KERALA_PINCODE_REGEX.test(prefill.pincode ?? "")
        ? (prefill.pincode ?? "")
        : "",
      phone: user?.phone ?? "",
      when: "date",
      slotId: "",
      preferredDate: /^\d{4}-\d{2}-\d{2}$/.test(prefill.date ?? "")
        ? (prefill.date ?? "")
        : "",
      preferredTime: /^\d{2}:\d{2}$/.test(prefill.time ?? "")
        ? (prefill.time ?? "")
        : "",
    },
  });

  // Fresh list of the worker's open slots. If there are any, "choose a slot" is the default.
  useEffect(() => {
    let cancelled = false;
    api
      .get<Slot[]>(`/workers/${worker._id}/slots`)
      .then(({ data }) => {
        if (cancelled) return;
        setSlots(data);
        // The AI picked a free slot → select it. It picked only a date → keep "date".
        if (prefill.slotId && data.some((s) => s._id === prefill.slotId)) {
          form.setValue("when", "slot");
          form.setValue("slotId", prefill.slotId);
        } else if (data.length > 0 && !prefill.date) {
          form.setValue("when", "slot");
        }
      })
      .catch((err: unknown) => {
        console.error("[request-form] Could not load slots:", err);
        if (!cancelled) setSlots([]); // still possible to choose a preferred date
      });
    return () => {
      cancelled = true;
    };
  }, [worker._id, form, prefill.slotId, prefill.date]);

  const when = useWatch({ control: form.control, name: "when" });
  const back = (
    <Button asChild variant="ghost" className="self-start">
      <Link href={`/workers/${worker._id}`}>
        <ArrowLeft />
        {t("backToProfile")}
      </Link>
    </Button>
  );

  // Rules the API also enforces — shown here so nobody fills a form for nothing.
  const blocked = isOwn(worker._id)
    ? t("ownProfile")
    : worker.availabilityStatus === "offline"
      ? t("offlineNote")
      : null;
  if (blocked) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-10">
        {back}
        <Alert>
          <CircleAlert />
          <AlertDescription>{blocked}</AlertDescription>
        </Alert>
      </div>
    );
  }

  async function onSubmit(values: FormValues) {
    const body = {
      workerId: worker._id,
      categoryId: values.categoryId,
      description: values.description,
      address: values.address,
      district: values.district,
      pincode: values.pincode,
      phone: values.phone,
      ...(values.when === "slot"
        ? { slotId: values.slotId }
        : {
            preferredDate: values.preferredDate,
            preferredTime: values.preferredTime || undefined,
          }),
    };
    try {
      const { data } = await api.post<ServiceRequest>("/requests", body);
      toast.success(t("sent"));
      router.push(`/dashboard/requests/${data._id}`);
    } catch (err) {
      console.error("[request-form] Submit failed:", err);
      toast.error(
        err instanceof ApiError
          ? (err.errors?.join("\n") ?? err.message)
          : String(err),
      );
    }
  }

  const today = istToday();
  const submitting = form.formState.isSubmitting;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-10">
      {back}
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">
            {t("formTitle", { name: worker.name })}
          </CardTitle>
          <CardDescription>{t("formSubtitle")}</CardDescription>
        </CardHeader>
        <CardContent>
          {worker.availabilityStatus === "busy" && (
            <Alert className="mb-6">
              <CircleAlert className="text-amber-600" />
              <AlertDescription>{t("busyWarning")}</AlertDescription>
            </Alert>
          )}
          <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
            <FieldGroup>
              {/* Service: one of the worker's categories */}
              <Controller
                control={form.control}
                name="categoryId"
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="categoryId">{t("service")}</FieldLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger
                        id="categoryId"
                        className="w-full"
                        aria-invalid={fieldState.invalid}
                      >
                        <SelectValue placeholder={t("servicePlaceholder")} />
                      </SelectTrigger>
                      <SelectContent>
                        {worker.categories.map((c) => (
                          <SelectItem key={c._id} value={c._id}>
                            {categoryLabel(c, locale, worker.otherService)}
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
                      rows={4}
                      aria-invalid={fieldState.invalid}
                    />
                    {!fieldState.invalid && (
                      <FieldDescription>
                        {t("descriptionHint")}
                      </FieldDescription>
                    )}
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />

              {/* When: a free slot, or a preferred date (+ optional time) */}
              <Controller
                control={form.control}
                name="when"
                render={({ field }) => (
                  <Field>
                    <FieldLabel>{t("when")}</FieldLabel>
                    <RadioGroup
                      value={field.value}
                      onValueChange={field.onChange}
                      className="flex flex-wrap gap-4"
                    >
                      <label className="flex items-center gap-2 text-sm">
                        <RadioGroupItem
                          value="slot"
                          disabled={!slots || slots.length === 0}
                        />
                        {t("whenSlot")}
                      </label>
                      <label className="flex items-center gap-2 text-sm">
                        <RadioGroupItem value="date" />
                        {t("whenDate")}
                      </label>
                    </RadioGroup>
                    {slots && slots.length === 0 && (
                      <FieldDescription>{t("noSlotsForm")}</FieldDescription>
                    )}
                  </Field>
                )}
              />

              {when === "slot" && slots && slots.length > 0 && (
                <Controller
                  control={form.control}
                  name="slotId"
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel>{t("chooseSlot")}</FieldLabel>
                      <RadioGroup
                        value={field.value}
                        onValueChange={field.onChange}
                        className="flex flex-col gap-3"
                      >
                        {groupByDate(slots).map(([date, daySlots]) => (
                          <div key={date} className="flex flex-col gap-1.5">
                            <span className="text-sm font-medium">
                              {formatDate(date, locale)}
                            </span>
                            <div className="flex flex-wrap gap-2">
                              {daySlots.map((s) => (
                                <label
                                  key={s._id}
                                  className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${field.value === s._id ? "border-brand-indigo bg-brand-indigo/10" : ""}`}
                                >
                                  <RadioGroupItem value={s._id} />
                                  {formatTimeRange(
                                    s.startTime,
                                    s.endTime,
                                    locale,
                                  )}
                                </label>
                              ))}
                            </div>
                          </div>
                        ))}
                      </RadioGroup>
                      {fieldState.invalid && (
                        <FieldError errors={[fieldState.error]} />
                      )}
                    </Field>
                  )}
                />
              )}

              {when === "date" && (
                <div className="grid gap-6 sm:grid-cols-2">
                  <Controller
                    control={form.control}
                    name="preferredDate"
                    render={({ field, fieldState }) => (
                      <Field data-invalid={fieldState.invalid}>
                        <FieldLabel htmlFor="preferredDate">
                          {t("preferredDate")}
                        </FieldLabel>
                        <Input
                          {...field}
                          id="preferredDate"
                          type="date"
                          min={today}
                          max={addDays(today, L.daysAhead)}
                          aria-invalid={fieldState.invalid}
                        />
                        {fieldState.invalid && (
                          <FieldError errors={[fieldState.error]} />
                        )}
                      </Field>
                    )}
                  />
                  <Controller
                    control={form.control}
                    name="preferredTime"
                    render={({ field }) => (
                      <Field>
                        <FieldLabel htmlFor="preferredTime">
                          {t("preferredTime")}
                        </FieldLabel>
                        <Input {...field} id="preferredTime" type="time" />
                        <FieldDescription>
                          {t("preferredTimeHint")}
                        </FieldDescription>
                      </Field>
                    )}
                  />
                </div>
              )}

              <Controller
                control={form.control}
                name="address"
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="address">{t("address")}</FieldLabel>
                    <Textarea
                      {...field}
                      id="address"
                      rows={2}
                      aria-invalid={fieldState.invalid}
                    />
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />

              <div className="grid gap-6 sm:grid-cols-2">
                <Controller
                  control={form.control}
                  name="district"
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor="district">
                        {tForm("district")}
                      </FieldLabel>
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                      >
                        <SelectTrigger
                          id="district"
                          className="w-full"
                          aria-invalid={fieldState.invalid}
                        >
                          <SelectValue
                            placeholder={tForm("districtPlaceholder")}
                          />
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
                  label={tForm("pincode")}
                  inputMode="numeric"
                />
              </div>

              <TextField
                control={form.control}
                name="phone"
                label={t("phone")}
                type="tel"
                inputMode="tel"
                description={t("phoneHint")}
              />

              <Button
                type="submit"
                disabled={submitting}
                className="self-start bg-brand-indigo text-white shadow-sm shadow-brand-indigo/25 hover:bg-brand-indigo/90"
              >
                <Send />
                {submitting ? t("sending") : t("send")}
              </Button>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
