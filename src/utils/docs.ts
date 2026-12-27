import type { Locale } from "../i18n/locale";
import { pageStrings } from "../i18n/page";
import { entryPath } from "../inkstone/addresses";
import { entriesIn } from "../inkstone/entries";
import type { Post } from "../inkstone/source";
import type { DocGroup } from "../ui/showcase/docs-types";

/**
 * The docs by section, which is the first tag of each. They come in the order they have in
 * Inkstone, where they are sorted by hand, and a section stands where its first one is.
 */
export function docGroups(docs: Post[], locale: Locale): DocGroup[] {
	const groups = new Map<string, DocGroup>();
	const others: DocGroup = { label: pageStrings[locale].docs.other, docs: [] };
	for (const doc of entriesIn(docs, locale)) {
		const section = doc.tags.at(0);
		const group = section
			? (groups.get(section.slug) ?? { label: section.label, docs: [] })
			: others;
		group.docs.push({
			href: entryPath(locale, "docs", doc),
			title: doc.title,
			summary: doc.excerpt,
		});
		if (section) {
			groups.set(section.slug, group);
		}
	}
	return [...groups.values(), others].filter((group) => group.docs.length > 0);
}
