import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.PORT ?? 4321);

export default defineConfig({
	testDir: "tests/e2e",
	// The site is one Worker with one local database: keep tests in a single
	// process so they don't race each other.
	workers: 1,
	fullyParallel: false,
	retries: process.env.CI ? 1 : 0,
	reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
	timeout: 45_000,
	expect: { timeout: 10_000 },
	use: {
		baseURL: `http://localhost:${PORT}`,
		trace: "retain-on-failure",
		screenshot: "only-on-failure",
	},
	projects: [
		{
			name: "desktop",
			use: {
				...devices["Desktop Chrome"],
				viewport: { width: 1440, height: 900 },
				launchOptions: {
					// CHROMIUM_PATH lets a machine with a pre-installed browser skip `playwright install`.
					executablePath: process.env.CHROMIUM_PATH ?? undefined,
					// Software WebGL so the shader backdrop can run in headless CI.
					args: [
						"--use-gl=angle",
						"--use-angle=swiftshader",
						"--enable-unsafe-swiftshader",
						"--ignore-gpu-blocklist",
					],
				},
			},
		},
		{
			name: "mobile",
			testMatch: /(responsive|smoke|matrix-seo|matrix-structure)\.spec\.ts/u,
			use: {
				...devices["Pixel 7"],
				launchOptions: { executablePath: process.env.CHROMIUM_PATH ?? undefined },
			},
		},
	],
	// No webServer block: `astro preview` daemonizes itself, which Playwright reads as
	// "exited early". Start it first (`bun run build && bun run preview`, or the CI
	// step), then run `bun run test:e2e`.
});
