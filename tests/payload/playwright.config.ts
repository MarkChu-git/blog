import { defineConfig, devices } from "@playwright/test";

/** The admin of payload/, against `vite preview --port 4620` there, with an empty database. */
export default defineConfig({
	testDir: ".",
	outputDir: "../../test-results/payload",
	workers: 1,
	timeout: 60_000,
	reporter: "list",
	use: {
		...devices["Desktop Chrome"],
		baseURL: "http://localhost:4620",
		viewport: { width: 1440, height: 900 },
		locale: "en-US",
		launchOptions: { executablePath: process.env.CHROMIUM_PATH },
	},
});
