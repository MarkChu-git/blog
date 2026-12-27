import { describe, expect, it } from "vite-plus/test";

import CodeBlock from "../../src/components/CodeBlock.astro";
import { normalise, render, renderDom } from "./support/render";

/** A type and not an interface, or it would not be the record that the renderer takes. */
// oxlint-disable-next-line typescript/consistent-type-definitions
type Code = {
	code: string;
	language?: string;
	filename?: string;
};

const block = (overrides: Partial<Code> = {}): Code => ({
	code: "const answer = 42;",
	...overrides,
});

const stripHeader = (html: string) => html.replace(/<div class="code-header".*?<\/div>/su, "");

/** Distinct light-theme colours used by token spans: more than one means real tokenising. */
function tokenColours(html: string): Set<string> {
	return new Set([...html.matchAll(/--shiki-light:(#[0-9a-f]{6})/giu)].map((m) => m[1]));
}

describe("codeBlock header", () => {
	it("shows the logo and the filename when both are set, and does not repeat the language", async () => {
		const { root } = await renderDom(CodeBlock, {
			props: block({ filename: "src/app.ts", language: "ts" }),
		});
		expect(root.querySelector(".code-filename")?.textContent).toBe("src/app.ts");
		expect(root.querySelector(".code-logo")?.getAttribute("aria-hidden")).toBe("true");
		expect(root.querySelector(".code-lang")).toBeNull();
	});

	it("shows only the language when there is no filename", async () => {
		const { root } = await renderDom(CodeBlock, { props: block({ language: "bash" }) });
		expect(root.querySelector(".code-lang")?.textContent).toBe("Bash");
		expect(root.querySelector(".code-filename")).toBeNull();
	});

	it("names an unknown language as written, without a logo", async () => {
		const { root } = await renderDom(CodeBlock, { props: block({ language: "Klingon" }) });
		expect(root.querySelector(".code-lang")?.textContent).toBe("Klingon");
		expect(root.querySelector(".code-logo")).toBeNull();
	});

	it("shows only the filename when there is no language", async () => {
		const { root } = await renderDom(CodeBlock, { props: block({ filename: "Makefile" }) });
		expect(root.querySelector(".code-filename")?.textContent).toBe("Makefile");
		expect(root.querySelector(".code-lang")).toBeNull();
	});

	it("drops the header entirely when there is neither", async () => {
		const { root } = await renderDom(CodeBlock, { props: block() });
		expect(root.querySelector(".code-header")).toBeNull();
		expect(root.querySelector(".code-block > pre.shiki")).not.toBeNull();
	});

	it("escapes markup in the filename and language labels", async () => {
		const payload = "<img src=x onerror=alert(1)>";
		const { root } = await renderDom(CodeBlock, {
			props: block({ filename: payload, language: payload }),
		});
		expect(root.querySelector(".code-header img")).toBeNull();
		expect(root.querySelector(".code-filename")?.textContent).toBe(payload);
		const unnamed = await renderDom(CodeBlock, { props: block({ language: payload }) });
		expect(unnamed.root.querySelector(".code-header img")).toBeNull();
		expect(unnamed.root.querySelector(".code-lang")?.textContent).toBe(payload);
	});
});

describe("codeBlock highlighting", () => {
	const SAMPLES: [string, string][] = [
		["ts", "const n: number = 1;\nexport function f(a: string) { return a; }"],
		["tsx", 'const A = () => <div className="x">{1}</div>;'],
		["js", "const o = { a: 1 }; function g() { return o.a; }"],
		["json", '{ "name": "x", "list": [1, 2, true, null] }'],
		["bash", 'echo "hi" | grep h > out.txt && ls -la'],
		["css", "a:hover { color: #fff; margin: 0 auto; }"],
		["html", '<div class="a"><p>hi</p></div>'],
		["python", "def f(x):\n    return [i for i in range(x)]"],
		["go", 'func main() { fmt.Println("hi") }'],
		["rust", 'fn main() { let x: u32 = 1; println!("{x}"); }'],
		["yaml", "name: ci\non:\n  push:\n    branches: [main]"],
		["toml", '[package]\nname = "x"\nversion = "1.0"'],
		["sql", "SELECT id, name FROM users WHERE id = 1;"],
		["diff", "- old line\n+ new line"],
		["dockerfile", "FROM node:22\nRUN npm ci"],
		["graphql", "query { user(id: 1) { name } }"],
	];

	it.each(SAMPLES)("tokenises %s into several colours", async (language, code) => {
		const html = await render(CodeBlock, { props: block({ language, code }) });
		expect(tokenColours(html).size).toBeGreaterThan(1);
	});

	it.each([
		["typescript", "ts"],
		["javascript", "js"],
		["sh", "bash"],
		["zsh", "bash"],
		["yml", "yaml"],
		["py", "python"],
		["markdown", "md"],
	])("resolves the alias %s to the %s grammar", async (alias, canonical) => {
		const code = "const a = 1; echo hi; x: y; def f(): pass; # heading";
		const aliased = await render(CodeBlock, { props: block({ language: alias, code }) });
		const direct = await render(CodeBlock, { props: block({ language: canonical, code }) });
		expect(normalise(stripHeader(aliased))).toBe(normalise(stripHeader(direct)));
	});

	it.each(["text", "plaintext", "txt", "klingon", "TypeScript2"])(
		"renders %s as plain text without throwing",
		async (language) => {
			const html = await render(CodeBlock, { props: block({ language, code: "const a = 1;" }) });
			expect(tokenColours(html).size).toBeLessThanOrEqual(1);
		},
	);

	it("matches language names case-insensitively", async () => {
		const upper = await render(CodeBlock, { props: block({ language: "TS" }) });
		expect(tokenColours(upper).size).toBeGreaterThan(1);
	});

	it("emits both themes as CSS variables and no fixed inline colour", async () => {
		const html = await render(CodeBlock, { props: block({ language: "ts" }) });
		expect(html).toContain("--shiki-light:");
		expect(html).toContain("--shiki-dark:");
		expect(html).toContain("--shiki-light-bg:");
		expect(html).toContain("--shiki-dark-bg:");
		expect(html).not.toMatch(/style="[^"]*(?<![-\w])color:/u);
	});

	it("makes the scrollable code region keyboard-focusable", async () => {
		const { root } = await renderDom(CodeBlock, { props: block({ language: "ts" }) });
		expect(root.querySelector("pre.shiki")?.getAttribute("tabindex")).toBe("0");
	});

	it("emits one line element per source line", async () => {
		const code = "a\nb\nc\nd";
		const { root } = await renderDom(CodeBlock, { props: block({ language: "ts", code }) });
		expect(root.querySelectorAll("code > .line")).toHaveLength(4);
	});

	it("keeps indentation and blank lines", async () => {
		const code = "function f() {\n\n\treturn 1;\n}";
		const { root } = await renderDom(CodeBlock, { props: block({ language: "ts", code }) });
		expect(root.querySelector("code")?.textContent).toBe(code);
	});

	it("round-trips the original text through the highlighter", async () => {
		const code = 'const s = "a < b && c > d"; // 日本語 🚀';
		const { root } = await renderDom(CodeBlock, { props: block({ language: "ts", code }) });
		expect(root.querySelector("code")?.textContent).toBe(code);
	});

	it("can be empty", async () => {
		const html = await render(CodeBlock, { props: block({ code: "" }) });
		expect(html).toContain("<pre");
	});

	it("handles a very long single line", async () => {
		const code = `const x = [${"1, ".repeat(5000)}];`;
		const { root } = await renderDom(CodeBlock, { props: block({ language: "ts", code }) });
		expect(root.querySelector("code")?.textContent).toBe(code);
	});
});

describe("codeBlock escaping", () => {
	it.each([
		["ts", "</code></pre><script>alert(1)</script>"],
		["html", '<img src=x onerror="alert(1)">'],
		["text", "<script>alert(1)</script>"],
		["bash", "echo '<svg/onload=alert(1)>'"],
	])("never turns %s code into live markup", async (language, code) => {
		const { root, html } = await renderDom(CodeBlock, { props: block({ language, code }) });
		expect(root.querySelector("script, img, pre svg")).toBeNull();
		expect(root.querySelector("code")?.textContent).toBe(code);
		expect(html).not.toContain("<script>");
	});
});

describe("codeBlock snapshots", () => {
	it("titled TypeScript block", async () => {
		const html = await render(CodeBlock, {
			props: block({
				language: "ts",
				filename: "greet.ts",
				code: "export const greet = (name: string) => name.trim();",
			}),
		});
		expect(normalise(html)).toMatchSnapshot();
	});

	it("untitled plain block", async () => {
		const html = await render(CodeBlock, { props: block({ code: "plain text" }) });
		expect(normalise(html)).toMatchSnapshot();
	});
});
