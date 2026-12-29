import { localePath, splitLocale, type Locale } from "../../src/i18n/locale";
import { routesIn } from "../support/demo";
import { PATH } from "../support/picks";

const localised = (locale: Locale) => routesIn(locale).map((path) => localePath(locale, path));

/** The pages in Chinese: only what has been translated. */
export const CHINESE_ROUTES: string[] = localised("zh");

/**
 * Every public route, derived from the files in `demo/` so new content is covered automatically.
 * Drafts are left out because they are not served, and what is unlisted because nothing leads
 * there.
 */
export const ROUTES: string[] = [...localised("en"), ...CHINESE_ROUTES];

/** What kind of page a route is: `/posts/a-title` and `/zh/posts/another` differ only in language. */
function kindOf(route: string) {
	const { locale, path } = splitLocale(route);
	return `${locale} ${path.replace(/^(\/[^/]+)\/.+$/u, "$1/*")}`;
}

/**
 * Looked at in place of the first of their kind: a long part of a series, one with a cover, and
 * code.
 */
const PICKED = new Set<string>([PATH.article, PATH.post, PATH.docDeploy]);
const isPicked = (route: string) => PICKED.has(splitLocale(route).path);

/** A page of every kind there is, in both languages. Pages of one kind share all of their code. */
export const ROUTE_KINDS: string[] = Object.values(Object.groupBy(ROUTES, kindOf)).flatMap(
	(routes = []) => (routes.some(isPicked) ? routes.filter(isPicked) : routes.slice(0, 1)),
);

/**
 * The pages the browser tests go through one by one: a page of every kind for a change, and all of
 * them once a day (`EVERY_PAGE=1`, see ci.yml).
 */
export const CHECKED_ROUTES: string[] = process.env.EVERY_PAGE ? ROUTES : ROUTE_KINDS;

/** Pages with long-form article bodies. */
export const ARTICLES = ROUTES.filter((r) => /^(?:\/zh)?\/posts\/./u.test(r));
