import { bindings, defineConfig, triggers } from "cf/config";

// Keep this file free of imports from src/. The dev server cannot load a module that this config
// also imports (every page 500s with "Failed to load url"), so the Worker, database and bucket
// names live here and the site's own fallbacks live in src/site.config.ts.
export default defineConfig({
	worker: {
		name: "my-emdash-site",
		compatibilityDate: "2026-02-24",
		compatibilityFlags: ["nodejs_compat"],
		entrypoint: "./src/worker.ts",
		triggers: [
			triggers.scheduled({
				schedule: "* * * * *",
			}),
		],
		env: {
			DB: bindings.d1({
				name: "my-emdash-site",
			}),
			MEDIA: bindings.r2({
				name: "my-emdash-media",
			}),
			LOADER: bindings.workerLoader(),
		},
	},
});
