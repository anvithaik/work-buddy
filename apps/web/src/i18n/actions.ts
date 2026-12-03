"use server";

import { cookies } from "next/headers";
import { isLocale, LOCALE_COOKIE } from "./request";

// Server Action: called from the language toggle button.
// Saves the language in a cookie for one year.
export async function setLocale(locale: string): Promise<void> {
  if (!isLocale(locale)) {
    throw new Error(`Unsupported language: ${locale}`);
  }
  (await cookies()).set(LOCALE_COOKIE, locale, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
}
