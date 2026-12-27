import { bindings, defineConfig } from "cf/config";

// Keep this file free of imports from src/. The dev server cannot load a module that this config
// also imports (every page 500s with "Failed to load url"), so the name of the
// Worker lives here and what the site is called in src/site.config.ts.
export default defineConfig({
	worker: {
		name: "blog",
		compatibilityDate: "2026-02-24",
		compatibilityFlags: ["nodejs_compat"],
		entrypoint: "./src/worker.ts",
		// The only address. With a domain the one at workers.dev is off, and has to be: the cache of
		// pages goes by path, so what was rendered for one host would be served on the other.
		domains: ["blog.markos.cat"],
		env: {
			// The site keys of the three spaces in Inkstone (`scripts/setup-inkstone.ts`). A deploy without
			// them is refused. On this computer they come from `.dev.vars` (`bun run demo`).
			INKSTONE_KEY: bindings.secret(),
			INKSTONE_NOTES_KEY: bindings.secret(),
			INKSTONE_DOCS_KEY: bindings.secret(),
			// Astro's adapter adds these two by itself; named here, the code can be checked against them.
			IMAGES: bindings.images(),
			ASSETS: bindings.assets(),
		},
	},
});
