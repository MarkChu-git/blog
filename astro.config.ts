import { readdirSync } from "node:fs";

import cloudflare from "@astrojs/cloudflare";
import { cacheCloudflare } from "@astrojs/cloudflare/cache";
import react from "@astrojs/react";
import stylex from "@stylexjs/unplugin";
import type { AstroIntegration } from "astro";
import { defineConfig, fontProviders } from "astro/config";

import { astryxCss } from "./config/astryx-css";
import { chineseFont } from "./config/chinese-font";
import { routeRules } from "./config/route-cache";
import { DEFAULT_LOCALE, LOCALES } from "./src/i18n/locale";
import { siteConfig } from "./src/site.config";

/** Where everything is written. Tests and a local site have one of their own. */
const inkstone = new URL(process.env.INKSTONE_URL ?? siteConfig.inkstone);

/** What is there once for the whole site. */
const IN_NO_LANGUAGE = /^(?:api\/|embed\/|en\/|robots\.txt|sitemap\.xml)/u;

/**
 * Serves every page of the site again under `/zh`, from the same files; `Astro.currentLocale` tells
 * them which language to speak.
 */
const chinesePages: AstroIntegration = {
	name: "chinese-pages",
	hooks: {
		"astro:config:setup": ({ injectRoute }) => {
			for (const file of readdirSync("src/pages", { recursive: true, encoding: "utf8" })) {
				if (!/\.(?:astro|ts)$/u.test(file) || IN_NO_LANGUAGE.test(file)) {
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
		// Whose pictures may be made smaller: what is uploaded in Inkstone, and what a film looks like.
		remotePatterns: [
			{
				protocol: inkstone.protocol.slice(0, -1),
				hostname: inkstone.hostname,
				port: inkstone.port,
			},
			{ protocol: "https", hostname: "i.ytimg.com" },
		],
		layout: "constrained",
		// Every picture is shown by a component with styles of its own, and these would be on all pages.
		responsiveStyles: false,
	},
	integrations: [chinesePages, react()],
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
		define: { "import.meta.env.INKSTONE_URL": JSON.stringify(inkstone.origin) },
		build: {
			rolldownOptions: {
				output: {
					// Name the two shared stylesheets: the layout's, and that of the content renderers (prose,
					// code, callouts, links). Otherwise a chunk takes the name of whichever module it happens to
					// hold, and the lines below (and scripts/check-bundle.ts) no longer find it.
					codeSplitting: {
						groups: [
							{
								name: "Base",
								test: /\/src\/(?:layouts\/Base\.astro|styles\/.*\.css|ui\/theme\/.*\.css)/u,
							},
							{
								name: "components",
								test: /\/src\/components\/[^?]*\?astro&type=style/u,
							},
						],
					},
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
