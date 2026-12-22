import type { Locale } from "../../src/i18n/locale";

interface Localised {
	locale?: string;
}

interface LocalisedSeed {
	content?: Record<string, Localised[] | undefined>;
	taxonomies?: Localised[];
	menus?: Localised[];
}

/** An entry, taxonomy, term or menu of the seed without a locale is in the default one. */
const isIn = (item: Localised, locale: Locale) => (item.locale ?? "en") === locale;

/**
 * The seed as a site in one language would have it: the entries, taxonomies and menus of `locale`.
 * A translated entry shares its slug with the original, so anything looked up by slug goes through
 * here first.
 */
export function seedIn<T extends object>(seed: T, locale: Locale = "en"): T {
	const { content = {}, taxonomies = [], menus = [] } = seed as LocalisedSeed;
	const inLocale = (items: Localised[] = []) => items.filter((item) => isIn(item, locale));
	return {
		...seed,
		content: Object.fromEntries(
			Object.entries(content).map(([collection, entries]) => [collection, inLocale(entries)]),
		),
		taxonomies: inLocale(taxonomies),
		menus: inLocale(menus),
	};
}
