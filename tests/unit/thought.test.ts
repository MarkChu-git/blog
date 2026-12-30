import { describe, expect, it } from "vite-plus/test";

import { lookOf, prepareThought, saidIn, wordsOf } from "../../src/features/notes/thought";
import { htmlOf, parse, plainText } from "../../src/inkstone/html";

const p = (words: string) => `<p>${words}</p>`;
const QUOTE = "<blockquote><p>Less.</p></blockquote>";
const PICTURE = '<figure class="kg-card kg-image-card"><img src="/a.png" alt="A cat"></figure>';
const LIST = "<ul><li>one</li><li>two</li><li>three</li><li>four</li></ul>";
const list = (letters: number) => `<ol><li>${"x".repeat(letters)}</li></ol>`;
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
		["line", p("x".repeat(170))],
		["text", p("x".repeat(171))],
		["line", p("字".repeat(85))],
		["text", p(`${"字".repeat(85)}x`)],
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

	it("marks a word like this, and nothing else about it", () => {
		expect(prepared(p("Ship it.")).out).toBe(
			'<p><span data-word style="--s:0">Ship </span><wbr><span data-word style="--s:0.5">it.</span><wbr></p>',
		);
	});

	it.each(["blockquote", "h2", "h3", "h4"])("takes the words of a %s one by one too", (name) => {
		expect(prepared(`<${name}>Ship it.</${name}>`)).toMatchObject({
			words: ["Ship ", "it."],
			more: false,
		});
	});

	it("keeps the number of a remark in one piece, and what the editor has framed", () => {
		const number = '<sup><a href="#note-1">1</a></sup>';
		const framed = '<span lang="fr">le mot juste</span>';
		const { words } = prepared(p(`word${number}${framed}`));
		expect(words).toStrictEqual(["word", number, framed]);
	});

	it("has nothing to say of a new line, or of a remark in the HTML", () => {
		const { words, moments } = prepared(p("One<br>two<!-- three -->"));
		expect(words).toStrictEqual(["One", "two"]);
		expect(moments).toStrictEqual([0, 0.5]);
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

	it("goes on in the next block where the last one ended, in pieces of several words", () => {
		const block = p("word ".repeat(25).trim());
		const { out, moments } = prepared(block + block);
		// 50 words in pieces of three, and one of a single word at the end of each block.
		expect(moments).toHaveLength(18);
		expect(moments[9]).toBe(0.5);
		expect(moments.at(-1)).toBe(0.98);
		expect(plainText(parse(out))).toBe("word ".repeat(50).trim());
	});

	it.each([
		["at the end of the block", "先睡。再想。", ["再想。"]],
		["also after a question", "睡了？", ["睡了？"]],
		["not before a closing quote", "他说“好。”", []],
		["not in the middle, where bold ends", "<strong>先睡。</strong>再想", []],
		["not after an English one", "Sleep.", []],
	])("hangs a full stop %s", (_, html, hanging) => {
		const out = htmlOf(prepareThought(p(html), "zh").content);
		const words = out.matchAll(/<span data-word data-stop="true"[^>]*>(.*?)<\/span>/gu);
		expect([...words].map((m) => m[1]).join("")).toBe(hanging.join(""));
	});

	it("shows up to three blocks", () => {
		const three = p("One.") + p("Two.") + p("Three.");
		expect(prepared(three)).toMatchObject({ blocks: 3, more: false });
		expect(prepared(three + p("Four."))).toMatchObject({ blocks: 3, more: true });
	});

	it("shows up to 420 letters, counted through all blocks and lists", () => {
		expect(prepared(p("x".repeat(420))).more).toBe(false);
		expect(prepared(p("x".repeat(421))).more).toBe(true);
		expect(prepared(p("字".repeat(210))).more).toBe(false);
		expect(prepared(p("字".repeat(211))).more).toBe(true);
		expect(prepared(p("x".repeat(20)) + list(400)).more).toBe(false);
		expect(prepared(p("x".repeat(20)) + list(401)).more).toBe(true);
		expect(prepared(list(400) + p("x".repeat(21)))).toMatchObject({ blocks: 1, more: true });
	});

	it("shows code of up to eight lines, however long they are, and it takes no room from the words", () => {
		expect(prepared(code(8)).more).toBe(false);
		expect(prepared(code(9)).more).toBe(true);
		expect(prepared(code(8).replace("</code>", "\n</code>")).more).toBe(false);
		const wide = `<pre><code>${"x".repeat(500)}</code></pre>`;
		expect(prepared(wide + p("Look."))).toMatchObject({ blocks: 2, more: false });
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

	it("says nothing of a picture without one, and only the name of a page", () => {
		const page = SONG.replace(
			"</a>",
			'<div class="kg-bookmark-description">Listen to it now</div></a>',
		);
		expect(saidIn(`${p("Look:")}<img src="/a.png">${page}`)).toBe("Look: A song");
	});
});
