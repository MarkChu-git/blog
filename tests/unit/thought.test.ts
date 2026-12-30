import { describe, expect, it } from "vite-plus/test";

import { lookOf, prepareThought, saidIn, wordsOf } from "../../src/features/notes/thought";
import { htmlOf, parse, plainText } from "../../src/inkstone/html";

const p = (words: string) => `<p>${words}</p>`;
const QUOTE = "<blockquote><p>Less.</p></blockquote>";
const PICTURE = '<figure class="kg-card kg-image-card"><img src="/a.png" alt="A cat"></figure>';
const LIST = "<ul><li>one</li><li>two</li><li>three</li><li>four</li></ul>";
const TABLE = "<table><tbody><tr><td>x</td></tr></tbody></table>";
const SONG =
	'<figure class="kg-card kg-bookmark-card"><a class="kg-bookmark-container" href="https://music.apple.com/us/album/a/1?i=2"><div class="kg-bookmark-title">A song</div></a></figure>';
const code = (lines: number) =>
	`<pre><code>${Array.from({ length: lines }, () => "x").join("\n")}</code></pre>`;

const prepared = (html: string) => {
	const { content, more } = prepareThought(html, "en");
	const out = htmlOf(content);
	return {
		out,
		more,
		blocks: content.length,
		words: [...out.matchAll(/<span data-word[^>]*>(.*?)<\/span><wbr>/gu)].map((m) => m[1]),
		moments: [...out.matchAll(/--s:([\d.]+)/gu)].map((m) => Number(m[1])),
	};
};

describe("lookOf", () => {
	it.each([
		["line", p("Ship it.")],
		["line", p("One.") + p("Two.")],
		["text", p("word ".repeat(50))],
		["text", p("字".repeat(90))],
		["text", p("Things:") + LIST],
		["quote", QUOTE + p("Somebody")],
		["picture", p("Look:") + PICTURE],
		["code", p("Look:") + code(2)],
		["link", p("Listen:") + SONG],
		["text", TABLE],
	])("is %s", (look, html) => {
		expect(lookOf(html)).toBe(look);
	});
});

describe("wordsOf", () => {
	it("cuts after each word, and keeps its punctuation and space with it", () => {
		expect(wordsOf("“Ship it,” small.", "en")).toStrictEqual(["“Ship ", "it,” ", "small."]);
	});

	it("knows where Chinese words end", () => {
		const words = wordsOf("今天把按钮挪了两个像素，然后找理由。", "zh");
		expect(words).toContain("今天");
		expect(words.some((word) => /^[，。]/u.test(word))).toBe(false);
	});
});

describe("prepareThought", () => {
	it("gives each word its moment, one after the other through all the text", () => {
		const { words, moments, more } = prepared(p("Ship it.") + p("Then rest."));
		expect(words).toStrictEqual(["Ship ", "it.", "Then ", "rest."]);
		expect(moments).toStrictEqual([0, 0.25, 0.5, 0.75]);
		expect(more).toBe(false);
	});

	it("keeps bold as it is, and links and code in one piece", () => {
		const { words, out } = prepared(
			p('<strong>so very </strong><a href="/a">a long link</a><code>npm run it</code>'),
		);
		expect(words).toStrictEqual([
			"so ",
			"very ",
			'<a href="/a">a long link</a>',
			"<code>npm run it</code>",
		]);
		expect(out).toMatch(/^<p><strong><span data-word/u);
	});

	it("leaves signs as text", () => {
		expect(prepared(p("a &lt;b&gt; &amp; c")).out).not.toMatch(/<b>/u);
	});

	it("cuts a long text into few pieces, and loses nothing", () => {
		const said = "One more word and then another. ".repeat(12).trim();
		const { words, out } = prepared(p(said));
		expect(words.length).toBeLessThanOrEqual(24);
		expect(plainText(parse(out))).toBe(said);
	});

	it("marks where a Chinese sentence ends a block, for its full stop to hang", () => {
		const { content } = prepareThought(p("先睡。再想。"), "zh");
		expect(htmlOf(content).match(/data-stop/gu)).toHaveLength(1);
	});

	it("takes what fits and says when there is more", () => {
		const long = p("word ".repeat(80));
		expect(prepared(long + long)).toMatchObject({ blocks: 1, more: true });
		expect(prepared(p("Look:") + code(30)).more).toBe(true);
		expect(prepared(TABLE)).toMatchObject({ blocks: 0, more: true });
	});

	it("counts a list as one block and leaves it whole", () => {
		const { out, blocks, more } = prepared(p("Things:") + LIST);
		expect(blocks).toBe(2);
		expect(more).toBe(false);
		expect(out).toContain(LIST);
	});
});

describe("saidIn", () => {
	it("says a picture by its description and a song by its name", () => {
		expect(saidIn(PICTURE + SONG + p("Asleep."))).toBe("A cat A song Asleep.");
	});
});
