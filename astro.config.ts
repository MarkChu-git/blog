import cloudflare from "@astrojs/cloudflare";
import react from "@astrojs/react";
import { d1, r2, sandbox } from "@emdash-cms/cloudflare";
import { formsPlugin } from "@emdash-cms/plugin-forms";
import webhookNotifier from "@emdash-cms/plugin-webhook-notifier";
import { blogBlocksPlugin } from "@local/blog-blocks";
import stylex from "@stylexjs/unplugin";
import { defineConfig, fontProviders } from "astro/config";
import emdash from "emdash/astro";

const installedFonts = fontProviders.npm({ remote: false });

export default defineConfig({
	output: "server",
	adapter: cloudflare(),
	image: {
		layout: "constrained",
		responsiveStyles: true,
	},
	integrations: [
		react(),
		emdash({
			database: d1({ binding: "DB", session: "auto" }),
			storage: r2({ binding: "MEDIA" }),
			plugins: [formsPlugin(), blogBlocksPlugin()],
			sandboxed: [webhookNotifier],
			sandboxRunner: sandbox(),
			// oxlint-disable-next-line typescript/no-deprecated -- the sandboxed webhook notifier is installed from the marketplace
			marketplace: "https://marketplace.emdashcms.com",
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
			// Geist has no Chinese; those characters come from Noto Sans SC on the pages that load it.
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
		{
			// Cut into about a hundred files by character; a browser fetches those a page needs.
			provider: installedFonts,
			name: "Noto Sans SC Variable",
			subsets: ["chinese-simplified"],
			cssVariable: "--font-chinese",
			weights: ["100 900"],
			styles: ["normal"],
			options: { package: "@fontsource-variable/noto-sans-sc", file: "wght.css" },
			fallbacks: [],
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
		plugins: [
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
