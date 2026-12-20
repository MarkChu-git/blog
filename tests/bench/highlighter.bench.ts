import { describe, it } from "vite-plus/test";

import { getHighlighter, resolveLanguage } from "../../src/utils/highlighter";

const highlighter = await getHighlighter();

const typescript = `export async function load(slug: string) {
	const res = await fetch(\`/api/posts/\${slug}\`);
	if (!res.ok) throw new Error(res.statusText);
	return (await res.json()) as { title: string };
}
`.repeat(10);

const json = JSON.stringify(
	{
		slug: "posts",
		fields: Array.from({ length: 20 }, (_, i) => ({ slug: `f${i}`, type: "string" })),
	},
	null,
	2,
);

describe("language resolution", () => {
	it("resolves known, aliased and unknown languages", async ({ bench }) => {
		await bench.compare(
			bench("known language", () => {
				resolveLanguage(highlighter, "typescript");
			}),
			bench("alias", () => {
				resolveLanguage(highlighter, "sh");
			}),
			bench("unknown language falls back to text", () => {
				resolveLanguage(highlighter, "brainfuck");
			}),
		);
	});
});

const themes = { light: "github-light", dark: "github-dark-high-contrast" };

describe("shiki with the JavaScript regex engine", () => {
	it("highlights typescript, json and plain text", async ({ bench }) => {
		await bench.compare(
			bench("typescript, 50 lines", () => {
				highlighter.codeToHtml(typescript, { lang: "ts", themes });
			}),
			bench("json, 20 fields", () => {
				highlighter.codeToHtml(json, { lang: "json", themes });
			}),
			bench("plain text", () => {
				highlighter.codeToHtml("just some words", { lang: "text", themes });
			}),
		);
	});
});
