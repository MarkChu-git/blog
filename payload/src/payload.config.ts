import path from "node:path";
import { fileURLToPath } from "node:url";

import { sqliteD1Adapter } from "@payloadcms/db-d1-sqlite";
import {
	BlocksFeature,
	FixedToolbarFeature,
	HeadingFeature,
	IndentFeature,
	lexicalEditor,
	LinkFeature,
} from "@payloadcms/richtext-lexical";
import { r2Storage } from "@payloadcms/storage-r2";
import { en } from "@payloadcms/translations/languages/en";
import { zh } from "@payloadcms/translations/languages/zh";
import { env } from "cloudflare:workers";
import { buildConfig } from "payload";

import { Callout, Code, Link } from "./collections/blocks";
import { Media } from "./collections/Media";
import { Notes } from "./collections/Notes";
import { Pages } from "./collections/Pages";
import { Posts } from "./collections/Posts";
import { Settings } from "./collections/Settings";
import { Categories, Series, Tags } from "./collections/terms";
import { Turns } from "./collections/Turns";
import { Users } from "./collections/Users";

const dirname = path.dirname(fileURLToPath(import.meta.url));

/** What the toolbar would offer and no page can show, or what is set up differently below. */
const NOT_OFFERED = new Set(["align", "checklist", "heading", "indent", "link", "relationship"]);

export default buildConfig({
	admin: {
		user: Users.slug,
		// Not Gravatar: it would be told who opens the admin.
		avatar: "default",
		dateFormat: "yyyy-MM-dd HH:mm",
		importMap: {
			baseDir: dirname,
			importMapFile: path.resolve(dirname, "app/_payload/importMap.js"),
		},
	},
	// Workers cap PBKDF2 at 100,000 iterations.
	auth: { passwordHashIterations: 100_000 },
	collections: [Posts, Notes, Series, Pages, Media, Categories, Tags, Users, Turns],
	globals: [Settings],
	// With an address of its own, only pages of that address may act for whoever is signed in.
	csrf: env.SITE_URL ? [env.SITE_URL] : [],
	// Nothing here speaks it, and what is not there cannot be asked.
	graphQL: { disable: true },
	i18n: { supportedLanguages: { en, zh }, fallbackLanguage: "en" },
	localization: {
		locales: [
			{ code: "en", label: "English" },
			{ code: "zh", label: "中文" },
		],
		defaultLocale: "en",
		// What is not translated is not shown in the other language.
		fallback: false,
	},
	editor: lexicalEditor({
		features: ({ defaultFeatures }) => [
			...defaultFeatures.filter(({ key }) => !NOT_OFFERED.has(key)),
			// The title of the page is its only `h1`.
			HeadingFeature({ enabledHeadingSizes: ["h2", "h3", "h4"] }),
			// For lists inside lists; a paragraph is never indented.
			IndentFeature({ disabledNodes: ["paragraph", "heading", "quote"] }),
			LinkFeature({ enabledCollections: ["posts", "pages", "series"] }),
			FixedToolbarFeature(),
			BlocksFeature({ blocks: [Code, Callout, Link] }),
		],
	}),
	// In the CLI `env` comes from `.dev.vars`; a secret set in the shell wins.
	secret: process.env.PAYLOAD_SECRET ?? env.PAYLOAD_SECRET,
	typescript: { outputFile: path.resolve(dirname, "payload-types.ts") },
	// The tables come from the migrations only, here as on Cloudflare. Otherwise a command that is
	// pointed at the deployed database would change its tables by itself.
	db: sqliteD1Adapter({ binding: env.D1, push: false }),
	storage: [r2Storage({ bucket: env.R2, collections: { media: true } })],
});
