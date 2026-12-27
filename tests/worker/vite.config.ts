import { fileURLToPath } from "node:url";

import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vite-plus";

export default defineConfig({
	root: fileURLToPath(new URL("../..", import.meta.url)),
	plugins: [cloudflareTest({ config: "./cloudflare.config.ts" })],
	resolve: {
		alias: {
			"@astrojs/cloudflare/entrypoints/server": fileURLToPath(
				new URL("stubs/astro-handler.ts", import.meta.url),
			),
		},
	},
	test: {
		name: "worker",
		include: ["tests/worker/**/*.test.ts"],
	},
});
