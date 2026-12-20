/**
 * Fails if any JavaScript source file is tracked (or staged) in git.
 * This repo is TypeScript-only: use .ts / .tsx / .astro instead of
 * .js / .jsx / .mjs / .cjs. Generated JS must be gitignored.
 *
 * Run: bun run check:no-js   (also wired to the pre-commit hook and CI)
 */
import { execFileSync } from "node:child_process";

const JS_EXT = /\.(?:js|jsx|mjs|cjs)$/i;

const tracked = execFileSync("git", ["ls-files", "--cached", "-z"], {
	encoding: "utf8",
	maxBuffer: 64 * 1024 * 1024,
})
	.split("\0")
	.filter(Boolean);

const offenders = tracked.filter((file) => JS_EXT.test(file));

if (offenders.length > 0) {
	console.error("JavaScript files are not allowed in this repository:\n");
	for (const file of offenders) console.error(`  - ${file}`);
	console.error(
		"\nRename to .ts/.tsx (or .astro), or add generated output to .gitignore.",
	);
	process.exit(1);
}

console.log(`check:no-js ok (${tracked.length} tracked files, no JavaScript)`);
