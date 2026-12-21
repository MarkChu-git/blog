import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.PORT ?? 4321);

export default defineConfig({
	testDir: "tests/e2e",
	// Every test is read-only against the same preview server, so tests run in parallel and can
	// be sharded one by one across CI runners (`--shard=i/N`). Locally one worker keeps the
	// software-rendered WebGL hero from starving the machine.
	fullyParallel: true,
	workers: process.env.CI ? 2 : 1,
	retries: process.env.CI ? 1 : 0,
	reporter: process.env.CI ? [["github"], ["blob"]] : "list",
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
