import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { SearchPage, type SearchHit } from "../../src/features/search/SearchPage";

const hit = (over: Partial<SearchHit> = {}): SearchHit => ({
	href: "/posts/one",
	title: "First post",
	...over,
});

function snippetOf(snippet: string) {
	const { container } = render(<SearchPage query="q" results={[hit({ snippet })]} />);
	const link = container.querySelector("ol a");
	return { container, link: link as HTMLElement };
}

describe("searchPage form", () => {
	it("renders a GET search form pointing at /search", () => {
		const { container } = render(<SearchPage query="" results={[]} />);
		const form = container.querySelector("form");
		expect(form?.getAttribute("method")).toBe("get");
		expect(form?.getAttribute("action")).toBe("/search");
		expect(form?.getAttribute("role")).toBe("search");
	});

	it("names the query field q and prefills it", () => {
		render(<SearchPage query="astro" results={[]} />);
		const field = screen.getByRole("searchbox");
		expect(field.getAttribute("name")).toBe("q");
		expect((field as HTMLInputElement).value).toBe("astro");
	});
});

describe("searchPage summary", () => {
	it("reports no results", () => {
		render(<SearchPage query="zzz" results={[]} />);
		expect(screen.getByText('No results for "zzz"')).toBeInstanceOf(HTMLElement);
	});

	it("uses the singular for one result", () => {
		render(<SearchPage query="one" results={[hit()]} />);
		expect(screen.getByText('1 result for "one"')).toBeInstanceOf(HTMLElement);
	});
});

describe("searchPage results", () => {
	it("links each result to its href with the title as a level-2 heading", () => {
		render(<SearchPage query="q" results={[hit({ href: "/posts/a-b", title: "A and B" })]} />);
		const link = screen.getByRole("link", { name: /A and B/u });
		expect(link.getAttribute("href")).toBe("/posts/a-b");
		expect(within(link).getByRole("heading", { level: 2 }).textContent).toBe("A and B");
	});
});

describe("searchPage snippet rendering", () => {
	it("wraps the matched segments in <mark>", () => {
		const { link } = snippetOf("the <mark>quick</mark> brown <mark>fox</mark>");
		expect([...link.querySelectorAll("mark")].map((m) => m.textContent)).toStrictEqual([
			"quick",
			"fox",
		]);
		expect(link.textContent).toContain("the quick brown fox");
	});

	it("decodes the entities the FTS index emits", () => {
		const { link } = snippetOf(
			"Tom &amp; Jerry say &quot;hi&quot; &#39;there&#39; &#x27;you&#x27;",
		);
		expect(link.textContent).toContain(`Tom & Jerry say "hi" 'there' 'you'`);
	});

	it("never turns escaped markup into elements", () => {
		const { link } = snippetOf("&lt;script&gt;alert(1)&lt;/script&gt; and &lt;b&gt;bold&lt;/b&gt;");
		expect(link.querySelector("script")).toBeNull();
		expect(link.querySelector("b")).toBeNull();
		expect(link.textContent).toContain("<script>alert(1)</script> and <b>bold</b>");
	});

	it("does not double-decode &amp;lt;", () => {
		const { link } = snippetOf("&amp;lt;");
		expect(link.textContent).toContain("&lt;");
		expect(link.textContent).not.toContain("<");
	});

	it("escapes raw angle brackets in the title as text", () => {
		render(<SearchPage query="q" results={[hit({ title: "<b>bold</b> title" })]} />);
		expect(document.querySelector("ol b")).toBeNull();
		expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("<b>bold</b> title");
	});

	it("escapes angle brackets in the echoed query", () => {
		render(<SearchPage query="<img src=x>" results={[]} />);
		expect(document.querySelector("img")).toBeNull();
		expect(screen.getByText('No results for "<img src=x>"')).toBeInstanceOf(HTMLElement);
	});
});
