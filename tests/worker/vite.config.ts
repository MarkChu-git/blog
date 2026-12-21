import { fileURLToPath } from "node:url";

import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vite-plus";

const stub = (name: string) => new URL(`stubs/${name}`, import.meta.url).pathname;

export default defineConfig({
	root: fileURLToPath(new URL("../..", import.meta.url)),
	plugins: [cloudflareTest({ config: "./cloudflare.config.ts" })],
	resolve: {
		alias: {
			"@astrojs/cloudflare/entrypoints/server": stub("astro-handler.ts"),
			"astro/app/entrypoint": stub("astro-app.ts"),
			"emdash/middleware": stub("emdash-middleware.ts"),
			"virtual:emdash/room-engine": stub("room-engine.ts"),
			"virtual:emdash/object-cache": stub("object-cache.ts"),
		},
	},
	test: {
		name: "worker",
		include: ["tests/worker/**/*.test.ts"],
	},
});
