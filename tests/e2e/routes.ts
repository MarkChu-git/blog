import { localePath, type Locale } from "../../src/i18n/locale";
import { routesIn } from "../support/demo";

const localised = (locale: Locale) => routesIn(locale).map((path) => localePath(locale, path));

/** The pages in Chinese: only what has been translated. */
export const CHINESE_ROUTES: string[] = localised("zh");

/**
 * Every public route, derived from the files in `demo/` so new content is covered automatically.
 * Drafts are left out because they are not served, and what is unlisted because nothing leads
 * there.
 */
export const ROUTES: string[] = [...localised("en"), ...CHINESE_ROUTES];

/** Pages with long-form article bodies. */
export const ARTICLES = ROUTES.filter((r) => /^(?:\/zh)?\/posts\/./u.test(r));
