import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { fromRoot } from "./paths";

export interface FakeProject {
	root: string;
	/** The `_astro` directory. */
	astro: string;
	write: (relative: string, content: string) => void;
	asset: (name: string, content: string) => void;
	remove: () => void;
}

export const TINY_BUDGET = {
	headroom: 0.1,
	chunk: { jsGzip: 4096, cssGzip: 4096 },
	site: { jsGzip: 8192, cssGzip: 8192 },
	routes: {
		"/": { jsGzip: 8192, cssGzip: 8192, fontsRaw: 4096, requests: 10 },
	},
	forbidden: [
		{ name: "a localhost URL", pattern: "localhost" },
		{ name: "console.log", pattern: String.raw`console\.log\(` },
		{ name: "a debugger statement", pattern: String.raw`\bdebugger\b` },
	],
};

/** A throwaway project directory with a fake Cloudflare build, a page with one island and a budget. */
export function createFakeProject(budget: unknown = TINY_BUDGET): FakeProject {
	const root = mkdtempSync(path.join(tmpdir(), "bundle-project-"));
	const astro = path.join(root, ".cloudflare/output/v1/workers/default/assets/_astro");
	mkdirSync(astro, { recursive: true });
	const write = (relative: string, content: string): void => {
		const full = path.join(root, relative);
		mkdirSync(path.dirname(full), { recursive: true });
		writeFileSync(full, content);
	};
	write("scripts/bundle-budget.json", JSON.stringify(budget));
	write("src/layouts/Base.astro", "<html><slot /></html>\n");
	write(
		"src/pages/index.astro",
		'---\nimport Island from "../ui/Island";\n---\n<Island client:load />\n',
	);
	write("seed/seed.json", JSON.stringify({ content: { posts: [{ slug: "hello" }] } }));
	const asset = (name: string, content: string): void => {
		const full = path.join(astro, name);
		mkdirSync(path.dirname(full), { recursive: true });
		writeFileSync(full, content);
	};
	asset("client.aaaa1111.js", 'import{r as e}from"./dep.bbbb2222.js";export{e};\n');
	asset("dep.bbbb2222.js", "export const r = 1;\n");
	asset("Island.cccc3333.js", 'import"./dep.bbbb2222.js";export default function Island(){}\n');
	asset("Base.dddd4444.css", "body{margin:0}\n");
	return {
		root,
		astro,
		write,
		asset,
		remove: () => {
			rmSync(root, { recursive: true, force: true });
		},
	};
}

/** Deterministic, poorly compressible text of about `bytes` bytes. */
export function noise(bytes: number): string {
	let state = 12_345;
	let out = "";
	while (out.length < bytes) {
		state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
		out += state.toString(36);
	}
	return out.slice(0, bytes);
}

export const CHECK_BUNDLE = fromRoot("scripts/check-bundle.ts");
