import stylex from "@stylexjs/unplugin";
import { defineConfig } from "vite-plus";

/**
 * Vitest configuration used only by Stryker (`bun run test:mutation`): every unit and property test
 * there is. Stryker itself picks those that reach a mutated module, and for each mutant those that
 * run its line. A list of names was kept here once, and what was not on it counted as not tested.
 */
export default defineConfig({
	resolve: {
		alias: {
			"cloudflare:workers": new URL("../tests/support/cloudflare.ts", import.meta.url).pathname,
		},
	},
	// Some of these tests draw a component.
	plugins: [stylex.vite()],
	oxc: { jsx: { runtime: "automatic", importSource: "react" } },
	test: {
		include: ["tests/{unit,property}/**/*.test.ts"],
		// These read the repository, and Stryker's copy of it has no hooks and no workflows.
		exclude: [
			"tests/unit/{architecture,coauthor-find,hooks-cli,no-coauthor,no-js-hook,repo-invariants}.test.ts",
		],
		environment: "node",
		env: { INKSTONE_URL: "https://ink.test" },
		testTimeout: 20_000,
	},
});
