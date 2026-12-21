import { defineConfig } from "vite-plus";

/**
 * Vitest configuration used only by Stryker (`bun run test:mutation`). It runs just the unit tests
 * that exercise the mutated modules, so each mutant is checked against a small, fast suite. Name a
 * new test after the module it covers (`<module>.test.ts` or `<module>-*.test.ts`) and it is picked
 * up here.
 */
export default defineConfig({
	test: {
		include: [
			"tests/unit/{format,motion,theme-mode,safe-href,internal-path,search-query,security-headers,reading-time,site-identity,snippet,highlighter}{,-*}.test.ts",
		],
		environment: "node",
		testTimeout: 20_000,
	},
});
