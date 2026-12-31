/**
 * An Inkstone on this computer with the texts of `demo/` in it, for working on the site and for its
 * tests. It is made anew each time, so what is in the files is what the site shows. Leave `bun run
 * demo` running, and start `bun run dev` in a second terminal.
 *
 * Its keys go into `.dev.vars`, where the Worker finds them. INKSTONE_PAGES, the `dist` folder of a
 * built Inkstone, adds the app itself, to write in.
 */
import { rmSync } from "node:fs";

import { inkstone } from "@tuuhub/inkstone-core";
import { inkstone as connect } from "@tuuhub/inkstone/client";
import { Glob, YAML } from "bun";

import { setUp } from "./spaces";

const PORT = Number(process.env.DEMO_PORT ?? 4680);
const SITE = process.env.DEMO_SITE ?? "http://localhost:4321";
const ROOT = `${import.meta.dir}/../demo`;
const DATA = `${import.meta.dir}/../.inkstone`;

/** What stands on top of a file. Only the one in English has more than a title and an excerpt. */
interface Front {
	title?: string;
	excerpt?: string;
	date?: string;
	series?: string;
	category?: string;
	tags?: string[];
	cover?: string;
	cover_alt?: string;
	cover_caption?: string;
	cover_by?: string;
	seo_title?: string;
	order?: number;
	draft?: boolean;
	unlisted?: boolean;
}

async function readText(path: string): Promise<{ front: Front; markdown: string }> {
	const text = await Bun.file(path).text();
	const [, front = "", markdown = text] = /^---\n(.*?)---\n(.*)$/su.exec(text) ?? [];
	return { front: (YAML.parse(front) as Front | null) ?? {}, markdown: markdown.trim() };
}

rmSync(DATA, { recursive: true, force: true });
const core = inkstone({
	data: DATA,
	origin: `http://localhost:${PORT}`,
	port: PORT,
	pages: process.env.INKSTONE_PAGES,
});
const ink = connect({ url: core.origin, key: core.key("demo", "publish") });
const secrets = await setUp(ink, SITE);

const TYPES: Record<string, string> = {
	csv: "text/csv",
	mp3: "audio/mpeg",
	webp: "image/webp",
};

/** The address of a picture, a sound or another file in the library. */
async function upload(name: string): Promise<string> {
	const type = TYPES[name.split(".").at(-1) ?? ""];
	const folder = type === TYPES.webp ? "pictures" : "files";
	const file = await Bun.file(`${ROOT}/${folder}/${name}`).bytes();
	const { address } = await ink.add_file({ data: file.toBase64(), type });
	return address;
}

/** A picture, or a file, is written with its name alone: `](a.webp)`, `src="a.mp3"`. */
const FILES = /(?<=\]\(|src="|cover=")[\w-]+\.(?:csv|mp3|webp)/gu;

const names = YAML.parse(await Bun.file(`${ROOT}/tags.yaml`).text()) as Record<
	string,
	{ en: string; zh: string }
>;
for (const [slug, { en, zh }] of Object.entries(names)) {
	// oxlint-disable no-await-in-loop -- the second changes what the first has made
	await ink.save_tag({ name: en, slug });
	await ink.save_tag({ tag: slug, lang: "zh", name: zh });
	// oxlint-enable no-await-in-loop
}

const FOLDERS = [
	{ folder: "pages", space: "Blog", visibility: "page" },
	{ folder: "posts", space: "Blog", visibility: "public" },
	{ folder: "notes", space: "Notes", visibility: "public" },
	{ folder: "docs", space: "Docs", visibility: "public" },
] as const;

for (const { folder, space, visibility } of FOLDERS) {
	const texts = [...new Glob("*.en.md").scanSync(`${ROOT}/${folder}`)].toSorted();
	for (const file of texts) {
		const slug = file.replace(".en.md", "");
		// oxlint-disable no-await-in-loop -- one library, which writes one thing after the other
		const { front, markdown } = await readText(`${ROOT}/${folder}/${file}`);
		const files = new Map<string, string>();
		for (const [name] of markdown.matchAll(FILES)) {
			files.set(name, await upload(name));
		}
		const { id } = await ink.create_post({
			space,
			slug,
			markdown: markdown.replaceAll(FILES, (name) => files.get(name) ?? name),
			// A note has none on the site, and Inkstone wants a name to call it by.
			title: front.title ?? slug,
			excerpt: front.excerpt,
			tags: front.tags?.map((tag) => names[tag].en),
			visibility: front.unlisted ? "unlisted" : visibility,
			published_at: front.date && `${front.date}T09:00:00Z`,
			order: front.order,
			share_image: front.cover && (await upload(front.cover)),
			share_image_alt: front.cover_alt,
			share_image_caption: front.cover_caption,
			share_image_by: front.cover_by
				? { name: front.cover_by, url: "https://example.com" }
				: undefined,
			seo_title: front.seo_title,
			fields: space === "Blog" ? { series: front.series, category: front.category } : undefined,
		});
		const translation = `${ROOT}/${folder}/${slug}.zh.md`;
		if (await Bun.file(translation).exists()) {
			const other = await readText(translation);
			await ink.edit_post({ post: id, lang: "zh", markdown: other.markdown });
			await ink.set_post({
				post: id,
				lang: "zh",
				title: other.front.title ?? slug,
				excerpt: other.front.excerpt,
			});
		}
		if (!front.draft) {
			const said = await ink.publish_post({ post: id });
			if (!said.published) {
				throw new Error(`${folder}/${slug}: ${JSON.stringify(said)}`);
			}
		}
		// oxlint-enable no-await-in-loop
	}
}

await Bun.write(
	`${import.meta.dir}/../.dev.vars`,
	Object.entries(secrets)
		.map(([name, key]) => `${name}=${key}\n`)
		.join(""),
);
console.log(`Inkstone with the demo texts: ${core.origin}`);
if (process.env.INKSTONE_PAGES) {
	console.log(`Sign in, once: ${core.link()}`);
}
