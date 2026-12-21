import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.PORT ?? 4321);
const BASE_URL = `http://localhost:${PORT}`;
// CHROMIUM_PATH lets a machine with a pre-installed browser skip `playwright install`.
const CHROMIUM_PATH = process.env.CHROMIUM_PATH ?? undefined;
// Firefox and WebKit projects are opt-in: `BROWSERS=all bunx playwright test --project=firefox`.
const ALL_BROWSERS = process.env.BROWSERS === "all";

// Software WebGL so the shader backdrop can run in headless CI.
const CHROMIUM_ARGS = [
	"--use-gl=angle",
	"--use-angle=swiftshader",
	"--enable-unsafe-swiftshader",
	"--ignore-gpu-blocklist",
];

// No `{platform}` suffix: there is one baseline per screenshot, and it is only valid for the machine
// class that recorded it (CI's ubuntu runners). Regenerate it there, never locally.
const VISUAL_SNAPSHOT_PATH = "{testDir}/__screenshots__/{projectName}/{testFileName}/{arg}{ext}";

/** The cheap, engine-sensitive specs that also run on Firefox and WebKit. */
const CROSS_BROWSER_MATCH = /(smoke|matrix-seo)\.spec\.ts/u;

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
	expect: {
		timeout: 10_000,
		toHaveScreenshot: {
			animations: "disabled",
			caret: "hide",
			scale: "css",
			// 1% of the pixels: absorbs sub-pixel text noise between two runs on the same image,
			// not a moved element, a changed colour or a missing glyph row.
			maxDiffPixelRatio: 0.01,
		},
	},
	use: {
		baseURL: BASE_URL,
		trace: "retain-on-failure",
		screenshot: "only-on-failure",
	},
	projects: [
		{
			name: "desktop",
			use: {
				...devices["Desktop Chrome"],
				viewport: { width: 1440, height: 900 },
				launchOptions: { executablePath: CHROMIUM_PATH, args: CHROMIUM_ARGS },
			},
		},
		{
			name: "mobile",
			testMatch: /(responsive|smoke|matrix-seo|matrix-structure)\.spec\.ts/u,
			use: {
				...devices["Pixel 7"],
				launchOptions: { executablePath: CHROMIUM_PATH },
			},
		},

		// Visual regression: every route x light/dark once per viewport, plus key components. Motion
		// is reduced and the WebGL backdrop and volatile text are neutralised by the specs, so the
		// pixels are deterministic on one machine class. Baselines are NOT committed from a
		// developer machine: see tests/visual/README.md.
		{
			name: "visual-desktop",
			testDir: "tests/visual",
			snapshotPathTemplate: VISUAL_SNAPSHOT_PATH,
			use: {
				...devices["Desktop Chrome"],
				viewport: { width: 1440, height: 900 },
				reducedMotion: "reduce",
				launchOptions: { executablePath: CHROMIUM_PATH, args: CHROMIUM_ARGS },
			},
		},
		{
			name: "visual-phone",
			testDir: "tests/visual",
			snapshotPathTemplate: VISUAL_SNAPSHOT_PATH,
			use: {
				...devices["Pixel 7"],
				reducedMotion: "reduce",
				launchOptions: { executablePath: CHROMIUM_PATH },
			},
		},

		// ARIA snapshots: the landmarks and main region of every route, plus the interactive
		// widgets. Baselines are YAML under tests/aria/__snapshots__ and are plain text, so they do
		// not depend on the machine that recorded them.
		{
			name: "aria",
			testDir: "tests/aria",
			snapshotPathTemplate: "{testDir}/__snapshots__/{testFileName}/{arg}{ext}",
			use: {
				...devices["Desktop Chrome"],
				viewport: { width: 1440, height: 900 },
				reducedMotion: "reduce",
				launchOptions: { executablePath: CHROMIUM_PATH, args: CHROMIUM_ARGS },
			},
		},

		// Resilience: hostile networks, devices, user preferences and input. The specs build their
		// own contexts where a test needs a different device or media setup.
		{
			name: "resilience",
			testDir: "tests/resilience",
			timeout: 90_000,
			use: {
				...devices["Desktop Chrome"],
				viewport: { width: 1440, height: 900 },
				launchOptions: { executablePath: CHROMIUM_PATH, args: CHROMIUM_ARGS },
			},
		},

		// Cross-browser (opt-in: BROWSERS=all).
		...(ALL_BROWSERS
			? [
					{
						name: "firefox",
						testMatch: CROSS_BROWSER_MATCH,
						use: { ...devices["Desktop Firefox"], viewport: { width: 1440, height: 900 } },
					},
					{
						name: "webkit",
						testMatch: CROSS_BROWSER_MATCH,
						use: { ...devices["Desktop Safari"], viewport: { width: 1440, height: 900 } },
					},
				]
			: []),
	],
	// No webServer block: `astro preview` daemonizes itself, which Playwright reads as
	// "exited early". Start it first (`bun run build && bun run preview`, or the CI
	// step), then run `bun run test:e2e`.
});
