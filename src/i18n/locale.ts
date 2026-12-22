/**
 * The site's languages. English is the default and has no prefix; Chinese lives under `/zh`. The
 * same list is in `astro.config.ts` (through this file), which serves every page in both.
 */
export const LOCALES = ["en", "zh"] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en";

/** The value of `<html lang>`. */
export const HTML_LANG: Record<Locale, string> = { en: "en", zh: "zh-Hans" };

/** Where dates take their form from. */
export const DATE_LOCALE: Record<Locale, string> = { en: "en-US", zh: "zh-CN" };

/** A locale of the site from `Astro.currentLocale`, a language tag, or nothing. */
export function toLocale(value: string | null | undefined): Locale {
	return LOCALES.find((l) => value === l || value?.startsWith(`${l}-`)) ?? DEFAULT_LOCALE;
}

export function otherLocale(locale: Locale): Locale {
	return locale === "en" ? "zh" : "en";
}

/** `/zh/posts` is `/posts` in Chinese. */
export function splitLocale(path: string): { locale: Locale; path: string } {
	const m = /^\/zh(?=$|[/?#])/u.exec(path);
	if (!m) {
		return { locale: DEFAULT_LOCALE, path };
	}
	const rest = path.slice(m[0].length);
	return { locale: "zh", path: rest.startsWith("/") ? rest : `/${rest}` };
}

/**
 * The address of one of the site's pages in a language: `/posts` becomes `/zh/posts`. An address
 * that already names a language keeps it; the admin, files and other sites are left alone.
 */
export function localePath(locale: Locale, path: string): string {
	const isPage = /^\/(?![/\\]|_emdash(?:\/|$))/u.test(path);
	if (locale === DEFAULT_LOCALE || !isPage || splitLocale(path).locale !== DEFAULT_LOCALE) {
		return path;
	}
	return `/${locale}${path.replace(/^\/(?=$|[?#])/u, "")}`;
}
