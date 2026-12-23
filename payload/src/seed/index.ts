/**
 * Fills an empty local database with the demo content of the EmDash site (`seed/seed.json`): `bun
 * run seed`. Entries that were two, one for each language, become one with both.
 */
import { readFileSync } from "node:fs";

import config from "@payload-config";
import { getPayload } from "payload";

import type { PortableBlock } from "../site/portable";
import { toLexical } from "./lexical";

interface Entry {
	id: string;
	slug: string;
	locale?: string;
	translationOf?: string;
	status: string;
	data: {
		title?: string;
		excerpt?: string;
		content?: PortableBlock[];
		featured_image?: { $media: { url: string; alt: string; filename: string } };
	};
	taxonomies?: Record<string, string[]>;
}
interface Term {
	id: string;
	slug: string;
	label: string;
	description?: string;
}
interface Seed {
	settings: { title: string; tagline: string };
	menus: { items: { label: string; url: string }[] }[];
	taxonomies: { name: string; locale?: string; terms: Term[] }[];
	content: Record<string, Entry[]>;
}

const seed = JSON.parse(
	readFileSync(new URL("../../../seed/seed.json", import.meta.url), "utf8"),
) as Seed;
const payload = await getPayload({ config });
const asAdmin = { overrideAccess: true } as const;

if ((await payload.count({ collection: "posts", ...asAdmin })).totalDocs > 0) {
	console.log("There is content already; nothing to do.");
	process.exit(0);
}

const media = async ({
	$media: { url, alt, filename },
}: {
	$media: { url: string; alt: string; filename: string };
}) => {
	const response = await fetch(url);
	if (!response.ok) {
		throw new Error(`${url} answered ${response.status}`);
	}
	const data = Buffer.from(await response.arrayBuffer());
	const { id } = await payload.create({
		collection: "media",
		data: { alt },
		file: { data, mimetype: "image/jpeg", name: filename, size: data.length },
		...asAdmin,
	});
	return id;
};

const terms = new Map<string, number>();
const covers = new Map(
	seed.content.series_covers.map(({ slug, data }) => [slug, data.featured_image]),
);
const KINDS = { category: "categories", tag: "tags", series: "series" } as const;
for (const [name, collection] of Object.entries(KINDS)) {
	const [en, zh] = ["en", "zh"].map((l) =>
		seed.taxonomies.find((t) => t.name === name && (t.locale ?? "en") === l),
	);
	for (const term of en?.terms ?? []) {
		const cover = collection === "series" ? covers.get(term.slug) : undefined;
		const { id } = await payload.create({
			collection,
			data: {
				name: term.label,
				slug: term.slug,
				...(term.description && { description: term.description }),
				...(cover && { cover: await media(cover) }),
			},
			...asAdmin,
		});
		terms.set(`${name}/${term.slug}`, id);
		const other = zh?.terms.find(({ slug }) => slug === term.slug);
		if (other) {
			await payload.update({
				collection,
				id,
				locale: "zh",
				data: {
					name: other.label,
					...(other.description && { description: other.description }),
				},
				...asAdmin,
			});
		}
	}
}

const DAY = 86_400_000;
const start = Date.UTC(2026, 11, 20, 9);
const wordsOf = ({ data, status }: Entry) => ({
	...(data.content && { content: toLexical(data.content) }),
	_status: status === "draft" ? ("draft" as const) : ("published" as const),
});

for (const collection of ["posts", "notes", "pages"] as const) {
	const all = seed.content[collection];
	const originals = all.filter(({ translationOf }) => !translationOf);
	for (const [i, entry] of originals.entries()) {
		const { data, slug, taxonomies = {} } = entry;
		const one = (name: string) => terms.get(`${name}/${taxonomies[name]?.[0]}`);
		// The seed has no dates. A series is read oldest first, so its parts are kept in that order.
		const at = new Date(start - (originals.length - i) * 9 * DAY).toISOString();
		const locale = entry.locale === "zh" ? "zh" : "en";
		const common = { ...wordsOf(entry), ...(collection === "pages" ? {} : { publishedAt: at }) };
		const own =
			collection === "notes"
				? { name: slug.replace(/^note-/u, "").replaceAll("-", " ") }
				: { title: data.title ?? slug, slug };
		const { id } = await payload.create({
			collection,
			locale,
			draft: entry.status === "draft",
			data: {
				...own,
				...common,
				...(collection === "posts" && {
					excerpt: data.excerpt,
					cover: data.featured_image && (await media(data.featured_image)),
					series: one("series"),
					category: one("category"),
					tags: (taxonomies.tag ?? []).flatMap((t) => terms.get(`tag/${t}`) ?? []),
				}),
			} as never,
			...asAdmin,
		});
		const other = all.find(({ translationOf }) => translationOf === entry.id);
		if (other) {
			await payload.update({
				collection,
				id,
				locale: "zh",
				data: {
					...wordsOf(other),
					...(collection !== "notes" && { title: other.data.title }),
					...(collection === "posts" && { excerpt: other.data.excerpt }),
				} as never,
				...asAdmin,
			});
		}
	}
	console.log(`${collection}: ${originals.length}`);
}

const [menu, menuZh] = seed.menus;
const settings = await payload.updateGlobal({
	slug: "settings",
	data: { ...seed.settings, menu: menu.items.map(({ label, url }) => ({ label, url })) },
	...asAdmin,
});
await payload.updateGlobal({
	slug: "settings",
	locale: "zh",
	data: {
		tagline: "够好，还不够。",
		menu: (settings.menu ?? []).map((item, i) => ({ ...item, label: menuZh.items[i].label })),
	},
	...asAdmin,
});
console.log("Seeded.");
process.exit(0);
