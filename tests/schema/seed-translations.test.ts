import { describe, expect, it } from "vite-plus/test";

import { localePath } from "../../src/i18n/locale";
import { seedIn } from "../support/seed-locale";
import { allEntries, seed } from "./support/seed";

const chinese = seedIn(seed, "zh");
const english = seedIn(seed, "en");
const translated = allEntries(chinese);

/** The kinds of block of a body in order, and the code in it, which is not translated. */
const outline = (content: unknown) =>
	(content as { _type: string; style?: string; language?: string }[]).map((b) =>
		[b._type, b.style, b.language].filter(Boolean).join(" "),
	);

describe("the Chinese half of the seed", () => {
	it("translates something in every collection, and leaves something in English", () => {
		for (const [collection, list] of Object.entries(chinese.content ?? {})) {
			// One picture does for both languages.
			if (collection === "series_covers") {
				continue;
			}
			expect(list.length, collection).toBeGreaterThan(0);
		}
		expect(chinese.content?.posts.length).toBeLessThan(english.content?.posts.length ?? 0);
	});

	// The sentence on the English home page is the tagline in the settings, so it has no entry.
	it.each(translated.filter((e) => e.entry.slug !== "home").map((e) => [e.entry.id, e] as const))(
		"%s belongs to an original at the same address, in the same shape",
		(_id, { collection, entry }) => {
			const original = english.content?.[collection].find((e) => e.id === entry.translationOf);
			expect(original?.slug).toBe(entry.slug);
			expect(entry.status).toBe(original?.status);
			expect(entry.taxonomies).toStrictEqual(original?.taxonomies);
			expect(Object.keys(entry.data).toSorted()).toStrictEqual(
				Object.keys(original?.data ?? {}).toSorted(),
			);
			expect(outline(entry.data.content)).toStrictEqual(outline(original?.data.content));
			expect(JSON.stringify(entry.data)).toMatch(/\p{Script=Han}/u);
		},
	);

	it("translates every term", () => {
		for (const taxonomy of english.taxonomies ?? []) {
			const other = chinese.taxonomies?.find((t) => t.name === taxonomy.name);
			expect(
				other?.terms?.map((t) => [t.translationOf, t.slug]),
				taxonomy.name,
			).toStrictEqual(taxonomy.terms?.map((t) => [t.id, t.slug]));
		}
	});

	it("has the same menu, leading to the Chinese pages", () => {
		expect(chinese.menus?.[0].items.map((i) => i.url)).toStrictEqual(
			english.menus?.[0].items.map((i) => localePath("zh", i.url ?? "")),
		);
	});
});
