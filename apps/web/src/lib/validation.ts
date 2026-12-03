"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { z } from "zod";
import { INDIAN_MOBILE_REGEX, NAME_MAX, NAME_MIN, PASSWORD_MIN } from "@workbuddy/shared";

// Form schemas. The RULES (lengths, phone pattern) come from @workbuddy/shared — the
// same numbers the backend uses. Only the error MESSAGES are translated here (EN/ML).
export function useAuthSchemas() {
  const t = useTranslations("validation");

  return useMemo(() => {
    const email = z.email(t("email"));
    const name = z
      .string()
      .trim()
      .min(NAME_MIN, t("nameMin", { min: NAME_MIN }))
      .max(NAME_MAX, t("nameMax", { max: NAME_MAX }));
    // Optional: empty string is allowed, otherwise it must be a valid mobile number.
    const phone = z
      .string()
      .trim()
      .refine((v) => v === "" || INDIAN_MOBILE_REGEX.test(v), t("phone"));

    const login = z.object({
      email,
      password: z.string().min(1, t("required")),
    });

    const register = z
      .object({
        name,
        email,
        phone,
        password: z.string().min(PASSWORD_MIN, t("passwordMin", { min: PASSWORD_MIN })),
        confirmPassword: z.string(),
      })
      .refine((d) => d.password === d.confirmPassword, {
        message: t("passwordMismatch"),
        path: ["confirmPassword"],
      });

    const completeProfile = z.object({ name, phone });
    const forgot = z.object({ email });

    return { login, register, completeProfile, forgot };
  }, [t]);
}
