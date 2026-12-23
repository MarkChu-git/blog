import stylex from "@stylexjs/unplugin";
import { defineConfig } from "vite-plus";

export default defineConfig({
	fmt: {
		useTabs: true,
		printWidth: 100,
		sortImports: true,
		jsdoc: true,
		astro: true,
		ignorePatterns: [
			"src/ui/vendor/**",
			"src/ui/theme/cat.*",
			".cloudflare/**",
			".astro/**",
			".lighthouseci/**",
			"emdash-env.d.ts",
			"bun.lock",
			"seed/seed.json",
			"tests/aria/__snapshots__/**",
			"payload/bun.lock",
			"payload/src/migrations/**",
			"payload/src/payload-types.ts",
			"payload/src/routeTree.gen.ts",
		],
	},
	lint: {
		plugins: [
			"eslint",
			"oxc",
			"typescript",
			"unicorn",
			"react",
			"react-perf",
			"jsx-a11y",
			"import",
			"jsdoc",
			"promise",
			"node",
			"vitest",
		],
		categories: {
			correctness: "error",
			suspicious: "error",
			perf: "error",
			pedantic: "error",
			style: "error",
			restriction: "error",
			nursery: "error",
		},
		ignorePatterns: [
			"src/ui/vendor/**",
			"src/ui/theme/cat.*",
			".cloudflare/**",
			".astro/**",
			"emdash-env.d.ts",
			// An experiment (payload/README.md). It is checked by its own `bun run typecheck` until it is
			// decided whether it stays.
			"payload/**",
		],
		rules: {
			"sort-keys": "off",
			"one-var": "off",
			"no-magic-numbers": "off",
			"no-undef": "off",
			"no-ternary": "off",
			"id-length": "off",
			"func-style": "off",
			"no-undefined": "off",
			"no-inline-comments": "off",
			"capitalized-comments": "off",
			"sort-imports": "off",
			"max-lines-per-function": "off",
			"max-statements": "off",
			"max-lines": "off",
			"max-params": "off",
			"max-depth": "off",
			"no-continue": "off",
			"no-plusplus": "off",
			"init-declarations": "off",
			"prefer-destructuring": "off",
			"no-negated-condition": "off",
			"no-use-before-define": "off",
			"no-nested-ternary": "off",
			"no-await-in-loop": "off",
			"no-console": "off",
			"no-void": "off",
			"no-implicit-coercion": "off",
			"prefer-named-capture-group": "off",
			"no-warning-comments": "off",
			"no-underscore-dangle": "off",
			"react/jsx-props-no-spreading": "off",
			"react/jsx-max-depth": "off",
			"react/jsx-no-literals": "off",
			"react/jsx-filename-extension": "off",
			"react/no-multi-comp": "off",
			"react/forbid-component-props": "off",
			"react/react-in-jsx-scope": "off",
			"react/set-state-in-effect": "off",
			"react/function-component-definition": "off",
			"typescript/prefer-readonly-parameter-types": "off",
			"typescript/explicit-function-return-type": "off",
			"typescript/explicit-module-boundary-types": "off",
			"typescript/strict-boolean-expressions": "off",
			"typescript/no-unsafe-type-assertion": "off",
			"typescript/promise-function-async": "off",
			"import/no-relative-parent-imports": "off",
			"import/no-named-export": "off",
			"import/no-default-export": "off",
			"import/prefer-default-export": "off",
			"import/group-exports": "off",
			"import/exports-last": "off",
			"import/max-dependencies": "off",
			"import/no-namespace": "off",
			"import/no-unassigned-import": "off",
			"import/unambiguous": "off",
			"import/no-nodejs-modules": "off",
			"import/consistent-type-specifier-style": "off",
			"unicorn/no-null": "off",
			"unicorn/filename-case": "off",
			"unicorn/prefer-module": "off",
			"unicorn/no-array-callback-reference": "off",
			"unicorn/no-nested-ternary": "off",
			"unicorn/no-negated-condition": "off",
			"unicorn/no-process-exit": "off",
			"oxc/no-optional-chaining": "off",
			"oxc/no-async-await": "off",
			"oxc/no-rest-spread-properties": "off",
			"jsdoc/require-returns": "off",
			"jsdoc/require-param": "off",
			"node/no-top-level-await": "off",
			"node/no-sync": "off",
			"node/no-process-env": "off",
			"promise/prefer-await-to-then": "off",
			"vitest/padding-around-all": "off",
			"vitest/padding-around-expect-groups": "off",
			"vitest/padding-around-test-blocks": "off",
			"vitest/prefer-expect-assertions": "off",
			"vitest/require-test-timeout": "off",
			"vitest/consistent-test-filename": "off",
			"vitest/require-hook": "off",
			"vitest/no-conditional-in-test": "off",
			"vitest/no-importing-vitest-globals": "off",
			"vitest/prefer-describe-function-title": "off",
			"vitest/require-top-level-describe": "off",
			"vitest/no-hooks": "off",
			"vitest/max-expects": "off",
			"jsx-a11y/prefer-tag-over-role": "off",
			// Effect cleanups return a function only on some paths; that is the React contract.
			"typescript/consistent-return": "off",
			// Astryx/StyleX props are rebuilt per render by design and nothing here is memoised.
			"react-perf/jsx-no-new-function-as-prop": "off",
			"react-perf/jsx-no-new-object-as-prop": "off",
			"react-perf/jsx-no-new-array-as-prop": "off",
			"react-perf/jsx-no-jsx-as-prop": "off",
			// @cloudflare/workers-types mistypes DOM append/before; appendChild/insertBefore stay.
			"unicorn/prefer-dom-node-append": "off",
			"unicorn/prefer-modern-dom-apis": "off",
			// Default-vs-named interop warnings fire on libraries we do not control.
			"import/no-named-as-default": "off",
			"import/no-named-as-default-member": "off",
			// Browser scripts are bundled as modules by Astro, so top-level functions are not globals.
			"no-implicit-globals": "off",
			// Astro frontmatter puts `export const prerender` before imports.
			"import/first": "off",
			// Fire-and-forget animation promises have no value to return.
			"promise/always-return": "off",
			"vite-plus/prefer-vite-plus-imports": "error",
		},
		overrides: [
			{
				// `.astro` modules are resolved by the Astro language server, not tsgolint.
				files: ["plugins/**/astro/index.ts"],
				rules: { "typescript/no-unsafe-assignment": "off" },
			},
			{
				// prefer-to-be-truthy/falsy rewrite `toBe(true)`, which prefer-strict-boolean-matchers
				// then rewrites back: the two cannot both hold. Keep the strict one.
				files: ["tests/**"],
				rules: { "vitest/prefer-to-be-truthy": "off", "vitest/prefer-to-be-falsy": "off" },
			},
			{
				// Same limitation for tests that import `.astro` components to render them.
				files: ["tests/astro/**/*.ts"],
				rules: {
					"typescript/no-unsafe-argument": "off",
					"typescript/no-unsafe-assignment": "off",
				},
			},
			{
				// Payload fixtures are the point of the security tests, and assertions nest helper calls.
				files: ["tests/**/*.ts"],
				rules: {
					"eslint/no-script-url": "off",
					"unicorn/max-nested-calls": "off",
					// Data-driven checks loop over every entry, so a failure must say which one.
					"vitest/valid-expect": ["error", { maxArgs: 2 }],
					// These two contradict prefer-strict-boolean-matchers, which is the stricter rule.
					"vitest/prefer-to-be-truthy": "off",
					"vitest/prefer-to-be-falsy": "off",
					// Fixtures are known-shaped; a `!` on seed data is clearer than a guard that cannot fire.
					"typescript/no-non-null-assertion": "off",
					// Loops over seed entries assert once per entry; there is no single unconditional assertion.
					"vitest/no-conditional-expect": "off",
					// Indexed access on fixtures is not typed as possibly-undefined (no noUncheckedIndexedAccess).
					"typescript/no-unnecessary-condition": "off",
				},
			},
			{
				// What tla-ts reads: a rule about a step, not about a state.
				files: ["tests/model/*.tla.ts"],
				rules: { "jsdoc/check-tag-names": ["error", { definedTags: ["always"] }] },
			},
			{
				// Tooling tests assert through helpers (expectDenied, expectAllowed, ...) and pass a
				// message to expect() so a failing spawn shows its stderr.
				files: ["tests/tooling/**"],
				rules: {
					"vitest/valid-expect": "off",
					// Workflow expressions such as ${{ github.token }} are the subject under test.
					"no-template-curly-in-string": "off",
					"vitest/expect-expect": ["error", { assertFunctionNames: ["expect", "expect*"] }],
				},
			},
		],
		options: {
			typeAware: true,
			typeCheck: false,
		},
		jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
	},
	// The same StyleX transform as astro.config.ts, so Astryx + StyleX components render in tests.
	plugins: [stylex.vite()],
	// tsconfig says jsx: preserve (Astro's React integration compiles JSX in the build); tests compile it themselves.
	oxc: { jsx: { runtime: "automatic", importSource: "react" } },
	test: {
		// One project per layer so each gets the environment it needs: plain Node for pure logic, the
		// Astro Vite pipeline for `.astro` components, and workerd for the Worker entry.
		projects: [
			{
				extends: true,
				test: { name: "unit", include: ["tests/unit/**/*.test.ts"], environment: "node" },
			},
			{
				extends: true,
				test: {
					name: "component",
					include: ["tests/component/**/*.test.{ts,tsx}"],
					environment: "jsdom",
					setupFiles: ["tests/component/setup.ts"],
				},
			},
			{
				extends: true,
				test: { name: "property", include: ["tests/property/**/*.test.ts"], environment: "node" },
			},
			{
				extends: true,
				test: { name: "plugin", include: ["tests/plugin/**/*.test.ts"], environment: "node" },
			},
			{
				extends: true,
				test: { name: "schema", include: ["tests/schema/**/*.test.ts"], environment: "node" },
			},
			{
				// Selected by `bun run bench`; `vp test run` finds no tests in it.
				extends: true,
				test: {
					name: "bench",
					include: [],
					environment: "node",
					benchmark: { include: ["tests/bench/**/*.bench.ts"] },
				},
			},
			{
				// Spawns git, bun, semgrep, gitleaks and actionlint in temporary repositories; under a
				// busy runner the 5s default produced spurious timeouts.
				extends: true,
				test: {
					name: "tooling",
					include: ["tests/tooling/**/*.test.ts"],
					environment: "node",
					testTimeout: 60_000,
					hookTimeout: 60_000,
				},
			},
			"tests/astro/vite.config.ts",
			"tests/worker/vite.config.ts",
		],
		coverage: {
			provider: "v8",
			// The logic that Node-side tests can reach: helpers, the Prose/CodeBlock/blog-blocks
			// components, the RSS endpoint and the Worker entry. Pages, layouts and React islands are
			// presentation shells exercised by the Playwright matrix, not by this report. The Worker
			// project is left out of the coverage run because workerd cannot report v8 coverage.
			include: [
				"src/utils/**/*.ts",
				"src/components/**/*.astro",
				"src/ui/*.ts",
				"src/pages/rss.xml.ts",
				"src/worker.ts",
				"plugins/*/src/**/*.{ts,astro}",
			],
			exclude: ["**/*.d.ts"],
			reporter: ["text-summary", "lcov"],
			reportsDirectory: "coverage",
			// Set just under what this scope measures today, so a drop fails the run.
			thresholds: { statements: 70, branches: 78, functions: 55, lines: 70 },
		},
	},
	staged: {
		"*.{ts,tsx}": "vp check --fix",
		"*.{json,md,css,yml,yaml}": "vp fmt --no-error-on-unmatched-pattern",
	},
});
