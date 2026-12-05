import { de, type Dictionary } from "./de";
import { en } from "./en";
import type { Locale } from "@/server/seeds";

export type { Dictionary, Locale };

export const dictionaries: Record<Locale, Dictionary> = { de, en };

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale] ?? de;
}

/** Simple `{key}` placeholder formatter. */
export function tr(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));
}
