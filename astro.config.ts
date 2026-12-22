import { readdirSync } from "node:fs";

import cloudflare from "@astrojs/cloudflare";
import { cacheCloudflare } from "@astrojs/cloudflare/cache";
import react from "@astrojs/react";
import { d1, r2, sandbox } from "@emdash-cms/cloudflare";
import { formsPlugin } from "@emdash-cms/plugin-forms";
import webhookNotifier from "@emdash-cms/plugin-webhook-notifier";
import { blogBlocksPlugin } from "@local/blog-blocks";
import stylex from "@stylexjs/unplugin";
import type { AstroIntegration } from "astro";
import { defineConfig, fontProviders } from "astro/config";
import emdash from "emdash/astro";

import { astryxCss } from "./config/astryx-css";
import { chineseFont } from "./config/chinese-font";
import { routeRules } from "./config/route-cache";
import { DEFAULT_LOCALE, LOCALES } from "./src/i18n/locale";

/**
 * Serves every page of the site again under `/zh`, from the same files; `Astro.currentLocale` tells
 * them which language to speak. What is in `src/pages/zh` exists in Chinese only.
 */
const chinesePages: AstroIntegration = {
	name: "chinese-pages",
	hooks: {
		"astro:config:setup": ({ injectRoute }) => {
			for (const file of readdirSync("src/pages", { recursive: true, encoding: "utf8" })) {
				if (!/\.(?:astro|ts)$/u.test(file) || file.startsWith("zh/")) {
					continue;
				}
				const route = file.replace(/\.(?:astro|ts)$/u, "").replace(/\/?index$/u, "");
				injectRoute({ pattern: `/zh/${route}`, entrypoint: `./src/pages/${file}` });
			}
		},
	},
};

const installedFonts = fontProviders.npm({ remote: false });

export default defineConfig({
	output: "server",
	i18n: { defaultLocale: DEFAULT_LOCALE, locales: [...LOCALES] },
	adapter: cloudflare(),
	cache: { provider: cacheCloudflare() },
	routeRules,
	image: {
		layout: "constrained",
		responsiveStyles: true,
	},
	integrations: [
		chinesePages,
		react(),
		emdash({
			// Reads asked for together share one trip to the database; else each waits for the last one.
			database: d1({ binding: "DB", session: "auto", coalesce: true }),
			storage: r2({ binding: "MEDIA" }),
			plugins: [formsPlugin(), blogBlocksPlugin()],
			sandboxed: [webhookNotifier],
			sandboxRunner: sandbox(),
			// oxlint-disable-next-line typescript/no-deprecated -- the sandboxed webhook notifier is installed from the marketplace
			marketplace: "https://marketplace.emdashcms.com",
			// The cached pages are the same for everyone, so the edit button is added in the browser.
			toolbar: "client",
		}),
	],
	// The font files come from npm packages, so a build never has to fetch them.
	fonts: [
		...(["normal", "italic"] as const).map((style) => ({
			provider: installedFonts,
			name: "Geist Variable",
			cssVariable: "--font-body",
			weights: ["100 900"] as [string],
			styles: [style] as [typeof style],
			options: {
				package: "@fontsource-variable/geist",
				file: style === "italic" ? "wght-italic.css" : "wght.css",
			},
			// Geist has no Chinese; those characters come from Noto Sans SC (Base.astro, global.css).
			// No space in the var(), or Astro takes it for a family name and puts it in quotes.
			fallbacks: ["var(--font-chinese,sans-serif)", "sans-serif"],
		})),
		{
			provider: installedFonts,
			name: "Geist Mono Variable",
			cssVariable: "--font-mono",
			weights: ["100 900"],
			styles: ["normal"],
			options: { package: "@fontsource-variable/geist-mono", file: "wght.css" },
			fallbacks: ["var(--font-chinese,monospace)", "monospace"],
		},
	],
	vite: {
		build: {
			rolldownOptions: {
				output: {
					// Name the two shared stylesheets: the layout's, and that of the content renderers (prose,
					// code, plugin blocks). Otherwise a chunk takes the name of whichever module it happens to
					// hold, and the lines below (and scripts/check-bundle.ts) no longer find it.
					codeSplitting: {
						groups: [
							{
								name: "Base",
								test: /\/src\/(?:layouts\/Base\.astro|styles\/.*\.css|ui\/theme\/.*\.css)/u,
							},
							{
								name: "components",
								test: /\/(?:src\/components|plugins\/blog-blocks\/src\/astro)\/[^?]*\?astro&type=style/u,
							},
						],
					},
				},
			},
		},
		environments: {
			ssr: {
				optimizeDeps: {
					// Vite would find these only while it renders the first page of a fresh checkout, and
					// start over in the middle of the request, with a second copy of React: a 500.
					include: [
						"@emdash-cms/plugin-forms",
						"@emdash-cms/plugin-forms/astro",
						"@local/blog-blocks",
						"@local/blog-blocks/astro",
					],
				},
			},
		},
		plugins: [
			astryxCss(),
			chineseFont(),
			stylex.vite({
				// StyleX appends its rules to ONE css asset. By default that is "the first .css asset",
				// which changes when a lazily loaded chunk imports CSS, and the
				// masthead then loses its styles until that chunk loads. Pin it to the layout's sheet.
				cssInjectionTarget: (fileName) => /(^|\/)Base\.[\w-]+\.css$/u.test(fileName),
			}),
		],
	},
	devToolbar: { enabled: false },
	server: {
		// Bind dual-stack (IPv4 + IPv6). Without this the dev server can
		// end up on [::1] only, and browsers that resolve localhost to
		// 127.0.0.1 get ERR_CONNECTION_REFUSED.
		host: true,
	},
});
