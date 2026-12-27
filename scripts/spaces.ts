/** What this site needs to find in Inkstone: used by the setup of a real one and by the demo. */
import type { inkstone } from "@tuuhub/inkstone/client";

const SERIES_AND_CATEGORY = [
	{ key: "series", label: "Series", type: "text" as const },
	{ key: "category", label: "Category", type: "text" as const },
];

/** The secret each key goes into, and what is set in Inkstone. The first space is always there. */
export const spacesFor = (site: string) => [
	{
		secret: "INKSTONE_KEY",
		space: "default",
		name: "Blog",
		sort: "date" as const,
		address: `${site}/posts/{slug}`,
		translation: `${site}/{lang}/posts/{slug}`,
		pages: `${site}/pages/{slug}`,
		draft: `${site}/{lang}/draft/blog/{key}`,
		fields: SERIES_AND_CATEGORY,
	},
	{
		secret: "INKSTONE_NOTES_KEY",
		name: "Notes",
		sort: "date" as const,
		address: `${site}/notes/{slug}`,
		translation: `${site}/{lang}/notes/{slug}`,
		draft: `${site}/{lang}/draft/notes/{key}`,
	},
	{
		secret: "INKSTONE_DOCS_KEY",
		name: "Docs",
		sort: "hand" as const,
		address: `${site}/docs/{slug}`,
		translation: `${site}/{lang}/docs/{slug}`,
		draft: `${site}/{lang}/draft/docs/{key}`,
	},
];

/**
 * Makes the three spaces, or changes those that are there, and connects them to the site. What
 * comes back is the value of each secret of the Worker. Inkstone says a key once, so each time
 * there are new ones; the last ones stay good until a day after the site first uses these.
 */
export async function setUp(ink: ReturnType<typeof inkstone>, site: string) {
	await ink.set_settings({ languages: ["en", "zh"] });
	const secrets: Record<string, string> = {};
	for (const { secret, space, ...settings } of spacesFor(site)) {
		// One after the other: the order they are made in is the order they are shown in.
		// oxlint-disable-next-line no-await-in-loop
		const { spaces } = await ink.list_spaces();
		const known = space ?? spaces.find(({ name }) => name === settings.name)?.space;
		// oxlint-disable-next-line no-await-in-loop
		const { space: id } = await ink.save_space({
			...settings,
			space: known,
			kind: "site",
			// Readers have the texts here and nowhere else: Inkstone's own pages would be a second copy.
			reader: false,
		});
		// oxlint-disable-next-line no-await-in-loop
		const { new_key: key } = await ink.connect_site({
			space: id,
			// Inkstone calls no address on a computer of its own: there the site keeps no pages anyway.
			hook: site.startsWith("https:") ? `${site}/api/inkstone` : undefined,
			new_key: true,
		});
		if (!key) {
			throw new Error(`Inkstone gave no key for ${settings.name}`);
		}
		secrets[secret] = key;
	}
	return secrets;
}
