import { describe, expect, it } from "vite-plus/test";

import Prose from "../../src/components/Prose.astro";
import { parse } from "../../src/inkstone/html";
import { renderDom } from "./support/render";

const show = async (text: string) => {
	const { root } = await renderDom(Prose, { props: { text } });
	return root;
};

const scripts = async (text: string) => {
	const shown = await show(text);
	return [...shown.querySelectorAll("script")].map((script) => script.getAttribute("src"));
};

const styles = async (text: string) => {
	const shown = await show(text);
	return shown.querySelectorAll('link[rel="stylesheet"]').length;
};

describe("a text of Inkstone", () => {
	it("is in the .prose container, as it was written", async () => {
		const text = '<p>Hello &lt;b&gt; <a href="/a">link</a></p><h2 id="x">X</h2>';
		const root = await show(text);
		expect(root.querySelectorAll(".prose")).toHaveLength(1);
		expect(root.querySelector(".prose")?.innerHTML.trim()).toBe(text);
	});

	it("fetches its first picture at once where that is the first thing on the page", async () => {
		const text = `<p>Hello</p>${'<figure class="kg-card kg-image-card"><img src="/a.png" alt=""></figure>'.repeat(2)}`;
		const loading = async (isOpening: boolean) => {
			const { root } = await renderDom(Prose, { props: { text, isOpening } });
			return [...root.querySelectorAll("img")].map((image) => image.getAttribute("loading"));
		};
		await expect(loading(true)).resolves.toStrictEqual(["eager", "lazy"]);
		await expect(loading(false)).resolves.toStrictEqual(["lazy", "lazy"]);
	});

	it("can be empty", async () => {
		const root = await show("");
		expect(root.querySelector(".prose")?.children).toHaveLength(0);
	});

	it("can be given as a tree somebody has changed", async () => {
		const { root } = await renderDom(Prose, { props: { text: parse("<p>A</p>") } });
		expect(root.querySelector(".prose > p")?.textContent).toBe("A");
	});

	it("has its code coloured by Shiki, under its name", async () => {
		const root = await show(
			'<figure class="kg-card kg-code-card"><figcaption>run.sh</figcaption><pre><code class="language-bash">echo "&lt;/pre&gt;&lt;script&gt;"</code></pre></figure>',
		);
		expect(root.querySelector(".prose > .code-block pre.shiki")).not.toBeNull();
		expect(root.querySelector(".code-filename")?.textContent.trim()).toBe("run.sh");
		expect(root.querySelector("pre")?.textContent).toBe('echo "</pre><script>"');
		expect(root.querySelector("script")).toBeNull();
	});

	it("has the site's own callouts, with everything in them", async () => {
		const root = await show(
			'<div class="kg-card kg-callout-card kg-callout-card-yellow"><div class="kg-callout-emoji">⚠️</div><div class="kg-callout-text"><strong>Careful</strong><br>Sharp<pre><code>x</code></pre></div></div>',
		);
		const callout = root.querySelector("aside.callout--warning");
		expect(callout?.querySelector(".callout-label")?.textContent).toBe("Careful");
		expect(callout?.querySelector(".callout-body")?.textContent).toContain("Sharp");
		expect(callout?.querySelector(".callout-body .code-block")).not.toBeNull();
	});

	it("has its buttons, films and pictures", async () => {
		const root = await show(
			'<div class="kg-card kg-button-card"><a class="kg-btn" href="https://example.com">Go</a></div>' +
				'<figure class="kg-card kg-embed-card"><iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ"></iframe></figure>' +
				'<ul><li>In a list: <img src="/media/a.png" alt="A" width="100" height="50"></li></ul>',
		);
		expect(root.querySelector("p > a")?.getAttribute("href")).toBe("https://example.com");
		expect(root.querySelector("iframe")?.getAttribute("src")).toContain("youtube-nocookie.com");
		const picture = root.querySelector("ul > li > img");
		expect(picture?.getAttribute("alt")).toBe("A");
		expect(picture?.getAttribute("loading")).toBe("lazy");
		expect(picture?.getAttribute("width")).toBe("100");
	});

	it("brings the styles of blocks where there is one, and a film by itself is one", async () => {
		await expect(styles("<p>A video</p>")).resolves.toBe(0);
		await expect(styles('<video controls width="240" src="/a.mp4"></video>')).resolves.toBe(1);
	});

	it("brings the scripts of Inkstone's own blocks only where there is such a block", async () => {
		await expect(scripts("<p>data-widget</p>")).resolves.toStrictEqual([]);
		await expect(scripts('<div data-widget="poll"></div>')).resolves.toStrictEqual([
			"https://ink.test/widgets.js",
		]);
		await expect(scripts('<div data-speech="x"></div>')).resolves.toStrictEqual([
			"https://ink.test/speech.js",
		]);
	});
});
