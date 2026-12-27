import { fileURLToPath } from "node:url";

import react from "@astrojs/react";
import stylex from "@stylexjs/unplugin";
import { getViteConfig } from "astro/config";

import site from "../../astro.config";

/**
 * What a page needs: something that draws its React parts, and the fonts it links to. Not the rest
 * of the site's config: the adapter would run everything in a Worker.
 */
const page = {
	configFile: false,
	integrations: [react()],
	fonts: site.fonts,
	vite: { plugins: [stylex.vite()] },
} as Parameters<typeof getViteConfig>[1];

export default getViteConfig(
	{
		// What only a Worker has: the keys of a made-up Inkstone (tests/support/inkstone.ts).
		resolve: {
			alias: {
				"cloudflare:workers": fileURLToPath(new URL("../support/cloudflare.ts", import.meta.url)),
			},
		},
		test: {
			name: "astro",
			include: ["tests/astro/**/*.test.ts"],
			environment: "node",
			env: { INKSTONE_URL: "https://ink.test" },
		},
	},
	page,
);
