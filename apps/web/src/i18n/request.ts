import { getRequestConfig } from "next-intl/server";
import { cookies } from "next/headers";
import { LOCALES, type Locale } from "@workbuddy/shared";

// Name of the cookie that remembers the chosen language.
export const LOCALE_COOKIE = "NEXT_LOCALE";

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

// Runs on the server for every request: decide the language and load its texts.
// No language in the URL — the choice is stored in a cookie instead.
export default getRequestConfig(async () => {
  const saved = (await cookies()).get(LOCALE_COOKIE)?.value;
  const locale: Locale = isLocale(saved) ? saved : "en";

  return {
    locale,
    messages: (await import(`../messages/${locale}.json`)).default,
  };
});
