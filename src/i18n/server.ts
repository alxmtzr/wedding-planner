import "server-only";
import { cookies, headers } from "next/headers";
import { getDictionary, type Dictionary, type Locale } from "./index";
import { getCurrentUser } from "@/server/session";

export const LOCALE_COOKIE = "wp_locale";

/** Resolves the active UI locale: user preference -> cookie -> browser Accept-Language -> "de". */
export async function resolveLocale(): Promise<Locale> {
  const user = await getCurrentUser();
  if (user?.locale) return user.locale;

  const cookieStore = await cookies();
  const cookieVal = cookieStore.get(LOCALE_COOKIE)?.value;
  if (cookieVal === "de" || cookieVal === "en") return cookieVal;

  const hdrs = await headers();
  const accept = hdrs.get("accept-language")?.toLowerCase() ?? "";
  if (accept.startsWith("en")) return "en";
  return "de";
}

export async function getServerI18n(): Promise<{ locale: Locale; t: Dictionary }> {
  const locale = await resolveLocale();
  return { locale, t: getDictionary(locale) };
}
