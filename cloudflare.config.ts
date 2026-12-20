import { bindings, defineConfig, triggers } from "cf/config";

export default defineConfig({
	worker: {
		name: "my-emdash-site",
		compatibilityDate: "2026-02-24",
		compatibilityFlags: [
			"nodejs_compat",
		],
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
