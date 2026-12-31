import { cloneNode } from "domhandler";
import { describe, expect, it } from "vite-plus/test";

import { htmlOf, openingOf, parse, piecesOf, plainText, type Piece } from "../../src/inkstone/html";

const only = (html: string): Piece | undefined => {
	const pieces = piecesOf(html);
	expect(pieces).toHaveLength(1);
	return pieces[0];
};

describe("what is only text", () => {
	it("goes out as it came, in one piece", () => {
		const html =
			'<p>中文 &amp; “signs” &lt;b&gt;</p><h2 id="a">A</h2><ul><li>one<br></li></ul><!-- x -->';
		expect(only(html)).toStrictEqual({ kind: "html", html });
	});

	it("is nothing for an empty text", () => {
		expect(piecesOf("")).toStrictEqual([]);
	});

	it("keeps blocks made in Inkstone with everything in them", () => {
		const html = '<div class="block" data-widget="x"><style>.x{color:red}</style><p>Hi</p></div>';
		expect(only(html)).toStrictEqual({ kind: "html", html });
	});
});

describe("code", () => {
	it("has its language, and its characters as they were written", () => {
		expect(only('<pre><code class="language-ts">a &lt; b\n</code></pre>')).toMatchObject({
			kind: "code",
			code: "a < b\n",
			language: "ts",
		});
	});

	it("has the name of its file", () => {
		const card =
			'<figure class="kg-card kg-code-card"><figcaption>src/a.ts</figcaption><pre><code>x</code></pre></figure>';
		expect(only(card)).toMatchObject({ kind: "code", filename: "src/a.ts", language: undefined });
	});

	it.each([
		['<pre><code class="hljs language-ts wide">x</code></pre>', "ts"],
		['<pre><code class="nolanguage-ts">x</code></pre>', undefined],
		["<pre><code>x</code></pre>", undefined],
		["<pre>x</pre>", undefined],
	])("in %s is in %s", (html, language) => {
		expect(only(html)).toStrictEqual({ kind: "code", code: "x", language, filename: undefined });
	});

	it("has the name of its file without the space around it", () => {
		expect(
			only(
				'<figure class="kg-card kg-code-card"><figcaption>\n src/a.ts </figcaption><pre>x</pre></figure>',
			),
		).toMatchObject({ filename: "src/a.ts" });
	});

	it("inside something else leaves that around it", () => {
		const [list] = piecesOf("<ol><li>Run<pre><code>x</code></pre></li><li>Done</li></ol>");
		expect(list).toMatchObject({
			kind: "element",
			name: "ol",
			pieces: [
				{ kind: "element", name: "li", pieces: [{ html: "Run" }, { kind: "code", code: "x" }] },
				{ kind: "html", html: "<li>Done</li>" },
			],
		});
	});
});

const callout = (color: string, emoji: string, text: string) =>
	only(
		`<div class="kg-card kg-callout-card kg-callout-card-${color}">${emoji && `<div class="kg-callout-emoji">${emoji}</div>`}<div class="kg-callout-text">${text}</div></div>`,
	);

describe("callouts", () => {
	it.each([
		["blue", "note"],
		["green", "tip"],
		["yellow", "warning"],
		["red", "danger"],
		["pink", "note"],
		["purple", "important"],
	])("in %s are a %s", (color, tone) => {
		expect(callout(color, "", "x")).toMatchObject({ kind: "callout", tone, sign: undefined });
	});

	it.each([
		["📝", "blue", "note"],
		["ℹ️", "blue", "info"],
		["📋", "blue", "summary"],
		["☑️", "blue", "todo"],
		["💡", "green", "tip"],
		["✅", "green", "success"],
		["❗", "purple", "important"],
		["🔎", "purple", "example"],
		["❓", "yellow", "question"],
		["⚠️", "yellow", "warning"],
		["🛑", "red", "danger"],
		["❌", "red", "danger"],
		["🐛", "red", "danger"],
		[" 🐛\n", "red", "danger"],
	])("with %s in %s are a %s, without the sign", (sign, color, tone) => {
		expect(callout(color, sign, "x")).toMatchObject({ tone, sign: undefined });
	});

	it.each(["💡", "ℹ️", "📝", "⚠️", "🛑", "✅"])(
		"leave out %s in a colour that is not its own, for it says no more",
		(sign) => {
			expect(callout("purple", sign, "x")).toMatchObject({ tone: "important", sign: undefined });
		},
	);

	it("may have no colour and no words", () => {
		expect(only('<div class="kg-card kg-callout-card"></div>')).toStrictEqual({
			kind: "callout",
			tone: "note",
			sign: undefined,
			title: undefined,
			pieces: [],
		});
	});

	it("take a first line in bold for their title", () => {
		expect(callout("green", "💡", "<strong>Mind</strong><br>the <em>gap</em>")).toMatchObject({
			title: "Mind",
			pieces: [{ html: "the <em>gap</em>" }],
		});
		expect(callout("green", "💡", "<strong>Mind</strong> the gap")).toMatchObject({
			title: undefined,
			pieces: [{ html: "<strong>Mind</strong> the gap" }],
		});
	});

	it("keep a sign only when it says more than the colour", () => {
		expect(callout("blue", "📝", "x")).toMatchObject({ sign: undefined });
		expect(callout("blue", "🐈", "x")).toMatchObject({ sign: "🐈" });
		expect(callout("green", "❓", "x")).toMatchObject({ tone: "tip", sign: "❓" });
	});
});

const song = (address: string) =>
	`<div class="ink-block ink-music" data-block="music"><div class="ink-in"><a class="music-song" href="${address}"><span class="music-words"><b>Flowing Water</b></span></a></div></div>`;

describe("everything else with a look of its own", () => {
	it("is a button, a picture, a card", () => {
		expect(
			only(
				'<div class="kg-card kg-button-card"><a class="kg-btn" href="/a">Go &amp; see</a></div>',
			),
		).toStrictEqual({ kind: "button", href: "/a", label: "Go & see" });
		expect(
			piecesOf('<figure><img src="/a.png" alt="A"><figcaption>B</figcaption></figure>'),
		).toMatchObject([
			{ name: "figure", pieces: [{ kind: "image", attributes: { src: "/a.png", alt: "A" } }, {}] },
		]);
		expect(
			only(
				'<figure class="kg-card kg-bookmark-card"><a class="kg-bookmark-container" href="https://example.com/a"><div class="kg-bookmark-title">T</div></a></figure>',
			),
		).toMatchObject({ kind: "link", link: { kind: "page", title: "T" } });
	});

	it("is a frame of another site only on a card for it", () => {
		const frame = '<iframe src="https://player.vimeo.com/video/76979871"></iframe>';
		expect(only(`<figure class="kg-card kg-embed-card">${frame}</figure>`)).toMatchObject({
			kind: "link",
			link: { kind: "video", site: "Vimeo" },
		});
		expect(only(`<p>${frame}</p>`)).toStrictEqual({ kind: "html", html: `<p>${frame}</p>` });
	});

	it("is a song that Apple plays, and any other as Inkstone wrote it", () => {
		expect(only(song("https://music.apple.com/us/song/2"))).toMatchObject({
			kind: "link",
			link: { kind: "sound", site: "Apple Music", title: "Flowing Water" },
		});
		const other = song("https://example.com/song/2");
		expect(only(other)).toStrictEqual({ kind: "html", html: other });
	});

	it("keeps what is written under a card, and has nothing under it otherwise", () => {
		expect(only(bookmarkWith("<figcaption>Read <em>this</em></figcaption>"))).toMatchObject({
			kind: "link",
			caption: "Read <em>this</em>",
		});
		expect(only(bookmarkWith(""))).toMatchObject({ kind: "link", caption: undefined });
		const film =
			'<figure class="kg-card kg-embed-card"><iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ"></iframe><figcaption>A film</figcaption></figure>';
		expect(only(film)).toMatchObject({
			kind: "link",
			link: { title: "A film" },
			caption: undefined,
		});
	});

	it("is left as it is when it leads nowhere", () => {
		const card = '<figure class="kg-card kg-bookmark-card"><a href="x">T</a></figure>';
		expect(only(card)).toStrictEqual({ kind: "html", html: card });
	});
});

const galleryWith = (more = "") =>
	`<div class="kg-gallery-image"><img src="/a.webp" alt="A">${more}</div>`;

const bookmarkWith = (more: string) =>
	`<figure class="kg-card kg-bookmark-card"><a class="kg-bookmark-container" href="https://example.com/a"></a>${more}</figure>`;

describe("a picture of a gallery", () => {
	it("is one thing with the words under it", () => {
		expect(piecesOf(galleryWith('<p class="kg-gallery-caption"> Folded </p>'))).toStrictEqual([
			{
				kind: "element",
				name: "div",
				attributes: { class: "kg-gallery-image" },
				pieces: [{ kind: "image", attributes: { src: "/a.webp", alt: "A" }, words: "Folded" }],
			},
		]);
	});

	it.each(["", '<p class="kg-gallery-caption"> </p>'])(
		"has none where nothing is said (%j)",
		(words) => {
			const [piece] = piecesOf(galleryWith(words));
			expect(piece).toMatchObject({ kind: "element", name: "div" });
			expect(piece.kind === "element" && piece.pieces[0]).toStrictEqual({
				kind: "image",
				attributes: { src: "/a.webp", alt: "A" },
			});
		},
	);

	it("is left as it is without a picture", () => {
		const text = '<div class="kg-gallery-image"><p class="kg-gallery-caption">Gone</p></div>';
		expect(only(text)).toStrictEqual({ kind: "html", html: text });
	});
});

const html = (text: string, name?: string) => htmlOf(parse(text, name));

describe("footnotes", () => {
	it("are numbered by where they are mentioned, and lead there and back", () => {
		expect(html("<p>A[^b] and[^a].</p><p>[^a]: First</p><p>[^b]: <em>Second</em></p>")).toBe(
			'<p>A<sup><a href="#note-1" id="ref-1">1</a></sup> and<sup><a href="#note-2" id="ref-2">2</a></sup>.</p>' +
				'<ol class="footnotes"><li id="note-1"><em>Second</em> <a href="#ref-1" aria-label="↑">↑</a></li>' +
				'<li id="note-2">First <a href="#ref-2" aria-label="↑">↑</a></li></ol>',
		);
	});

	it("can be mentioned twice, and the way back is to the first", () => {
		const out = html("<p>A[^1] B[^1]</p><p>[^1]: N</p>");
		expect(out.match(/href="#note-1"/gu)).toHaveLength(2);
		expect(out.match(/id="ref-1"/gu)).toHaveLength(1);
	});

	it("are explained once, however often they are mentioned", () => {
		expect(html("<p>A[^1] B[^1]</p><p>[^1]: N</p>")).toBe(
			'<p>A<sup><a href="#note-1" id="ref-1">1</a></sup> B<sup><a href="#note-1">1</a></sup></p>' +
				'<ol class="footnotes"><li id="note-1">N <a href="#ref-1" aria-label="↑">↑</a></li></ol>',
		);
	});

	it.each(["[^cats]: N", "[^cats]:N", " \n[^cats]:  N"])("are explained in %j", (note) => {
		expect(html(`<p>A[^cats]</p><p>${note}</p>`)).toBe(
			'<p>A<sup><a href="#note-1" id="ref-1">1</a></sup></p>' +
				'<ol class="footnotes"><li id="note-1">N <a href="#ref-1" aria-label="↑">↑</a></li></ol>',
		);
	});

	it.each(["See [^1]: N", "x[^1]: N", "[^1] N", "[^]: N"])(
		"are not explained in %j, which is only text",
		(text) => {
			expect(html(`<p>A[^1]</p><p>${text}</p>`)).toBe(`<p>A[^1]</p><p>${text}</p>`);
		},
	);

	it("leave a mark beside them that nothing explains", () => {
		expect(html("<p>A[^1] B[^x]</p><p>[^1]: N</p>")).toMatch(/<\/sup> B\[\^x\]<\/p>/u);
	});

	it("are not made of what was set as it was typed", () => {
		expect(html("<p>A[^1]</p><pre>B[^1]</pre><p>[^1]: N</p>")).toContain("<pre>B[^1]</pre>");
	});

	it("are not made of code, or of what nothing explains", () => {
		const text = "<p>A[^x] <code>[^1]</code></p><pre><code>a[^1]</code></pre>";
		expect(html(text)).toBe(text);
		expect(html(`${text}<p>[^1]: N</p>`)).toBe(text);
	});

	it("have names of their own when several texts share a page", () => {
		expect(html("<p>A[^1]</p><p>[^1]: N</p>", "cats-")).toContain('href="#cats-note-1"');
	});

	it("leave what stands beside them as text", () => {
		expect(html("<p>a &lt;b&gt; [^1]</p><p>[^1]: N</p>")).toMatch(/^<p>a &lt;b&gt; <sup>/u);
	});
});

describe("plainText", () => {
	it("has a space where a line ended, and none of the code of a block", () => {
		const words = plainText(
			parse(
				"<style>a{}</style><h2>One</h2><p>two<br>th<b>re</b>e</p><script>x</script><ul><li>4</li></ul>",
			),
		);
		expect(words).toBe("One two three 4");
	});

	it.each(["p", "h1", "h2", "h3", "h4", "li", "blockquote", "pre", "div"])(
		"keeps the last word of a %s from the next",
		(name) => {
			expect(plainText(parse(`<${name}>one</${name}><b>two</b>`))).toBe("one two");
		},
	);

	it.each(["td", "th"])("keeps one %s from the next", (name) => {
		const row = `<tr><${name}>one</${name}><${name}>two</${name}></tr>`;
		expect(plainText(parse(`<table><tbody>${row}</tbody></table>`))).toBe("one two");
	});
});

const namesIn = (text: string) =>
	[...htmlOf(parse(text)).matchAll(/<input[^>]*>/gu)].map(
		([box]) => /aria-label="([^"]*)"/u.exec(box)?.[1],
	);

describe("a list of things to do", () => {
	it("calls each box what is beside it, for whoever does not see it", () => {
		const [list] = piecesOf(
			'<ul class="contains-task-list"><li><input type="checkbox" disabled checked> Water the <em>plants</em></li></ul>',
		);
		expect(list).toStrictEqual({
			kind: "html",
			html: expect.stringContaining('aria-label="Water the plants"') as string,
		});
	});

	it("does not say what is under it, and says what a picture shows", () => {
		const box = '<input type="checkbox">';
		expect(namesIn(`<ul><li>${box} All<ul><li>${box} One</li></ul></li></ul>`)).toStrictEqual([
			"All",
			"One",
		]);
		expect(namesIn(`<ul><li>${box}<img src="/a.png" alt="A tap"></li></ul>`)).toStrictEqual([
			"A tap",
		]);
	});

	it("does not say what is under it by number, or that a picture says nothing", () => {
		const box = '<input type="checkbox">';
		expect(namesIn(`<ul><li>${box} All<ol><li>One</li></ol></li></ul>`)).toStrictEqual(["All"]);
		expect(namesIn(`<ul><li>${box}<img src="/a.png"> Water</li></ul>`)).toStrictEqual(["Water"]);
	});

	it("gives no name where there is nothing to say", () => {
		const list = '<ul><li><input type="checkbox"></li></ul>';
		expect(htmlOf(parse(list))).not.toContain("aria-label");
	});

	it("is named although it has an id, as long as no label is for it", () => {
		expect(
			namesIn('<ul><li><input type="checkbox" id="a"> A <label for="b">B</label></li></ul>'),
		).toStrictEqual(["A B"]);
	});

	it("is not one of words to write", () => {
		expect(namesIn('<ul><li><input type="text"> Name</li></ul>')).toStrictEqual([undefined]);
	});

	it("leaves what has a name, and what is no such box", () => {
		expect(namesIn('<p><input type="submit" value="Send"> Now</p>')).toStrictEqual([undefined]);
		expect(namesIn('<label><input type="checkbox"> Yes</label>')).toStrictEqual([undefined]);
		expect(namesIn('<ul><li><input type="checkbox" title="A"> B</li></ul>')).toStrictEqual([
			undefined,
		]);
		expect(namesIn('<p><input type="checkbox"> No list</p>')).toStrictEqual([undefined]);
		expect(
			namesIn('<ul><li><input type="checkbox" id="a"> A <label for="a">Yes</label></li></ul>'),
		).toStrictEqual([undefined]);
		expect(namesIn('<ul><li><p><input type="checkbox"> A</p></li></ul>')).toStrictEqual(["A"]);
		expect(namesIn('<ul><li><input type="checkbox" aria-label="Mine"> A</li></ul>')).toStrictEqual([
			"Mine",
		]);
	});
});

const slipOf = (text: string) =>
	`<div class="kg-card kg-callout-card"><div class="kg-callout-text">${text}</div></div>`;
const opening = (text: string) => openingOf(piecesOf(text))?.kind;

describe("the first picture", () => {
	const image = '<figure class="kg-card kg-image-card"><img src="/a.png" alt=""></figure>';

	it("is one that is on the screen before anybody scrolls", () => {
		expect(opening(`<p>Hello</p>${image}${image}`)).toBe("image");
		expect(opening(`<p>${"word ".repeat(200)}</p>${image}`)).toBeUndefined();
		const slip =
			'<div class="kg-card kg-callout-card kg-callout-card-blue"><div class="kg-callout-text">Mind</div></div>';
		expect(opening(`${slip}<p>Hello</p>${image}`)).toBe("image");
		expect(opening("<p>Hello</p>")).toBeUndefined();
		expect(opening("")).toBeUndefined();
	});

	it("may be that of a link", () => {
		const card =
			'<figure class="kg-card kg-bookmark-card"><a class="kg-bookmark-container" href="https://example.com/a"></a></figure>';
		expect(opening(`<p>Hello</p>${card}${image}`)).toBe("link");
	});

	it.each([
		["text", (text: string) => `<p>${text}</p>`],
		["code", (text: string) => `<pre>${text}</pre>`],
		["a callout", slipOf],
	])("is on the first screen after 499 letters of %s, and not after 500", (_, of) => {
		expect(opening(`${of("a".repeat(499))}${image}`)).toBe("image");
		expect(opening(`${of("a".repeat(500))}${image}`)).toBeUndefined();
	});

	it("may stand under a button, which is little to read", () => {
		const button = '<div class="kg-card kg-button-card"><a href="/a">Go</a></div>';
		const pieces = piecesOf(`${button}${image}`);
		expect(openingOf(pieces)).toMatchObject({ kind: "image" });
	});

	it("is there however much comes after it", () => {
		expect(opening(`${image}<p>${"a".repeat(900)}</p>`)).toBe("image");
	});
});

describe("blocks that take the width of the column", () => {
	it("frames a table, so that it moves and not the page", () => {
		expect(only('<table class="a"><tbody><tr><td>1</td></tr></tbody></table>')).toMatchObject({
			kind: "element",
			name: "div",
			attributes: { class: "table-frame", tabindex: "0" },
			pieces: [{ kind: "element", name: "table", attributes: { class: "a" } }],
		});
	});

	it("frames a table without a class, and one that was taken out of its text", () => {
		const table = "<table><tbody><tr><td>1</td></tr></tbody></table>";
		const framed = [{ name: "div", attributes: { class: "table-frame" } }];
		expect(piecesOf(table)).toMatchObject(framed);
		expect(piecesOf(parse(table).map((node) => cloneNode(node, true)))).toMatchObject(framed);
	});

	it("leaves the table of a block of Inkstone's alone", () => {
		const block = '<div class="ink-block"><table><tbody><tr><td>1</td></tr></tbody></table></div>';
		expect(only(block)).toStrictEqual({ kind: "html", html: block });
	});

	it("knows a sound and a file", () => {
		expect(
			only(
				'<div class="kg-card kg-audio-card"><audio src="/media/a.mp3"></audio><div class="kg-audio-title">Key</div></div>',
			),
		).toStrictEqual({ kind: "sound", src: "/media/a.mp3", title: "Key", cover: undefined });
		expect(
			only(
				'<div class="kg-card kg-audio-card"><img class="kg-audio-thumbnail" src="/media/a.webp"><audio src="/media/a.mp3"></audio></div>',
			),
		).toMatchObject({ kind: "sound", cover: "/media/a.webp" });
		expect(
			only(
				'<div class="kg-card kg-file-card"><a href="/media/a.csv" download="a.csv"><div class="kg-file-card-metadata">CSV</div></a></div>',
			),
		).toStrictEqual({
			kind: "file",
			href: "/media/a.csv",
			name: "a.csv",
			title: "a.csv",
			about: "CSV",
		});
	});

	it("has the titles of a sound and a file without the space around them", () => {
		expect(
			only(
				'<div class="kg-card kg-audio-card"><audio src="/a.mp3"></audio><div class="kg-audio-title">\n Key </div></div>',
			),
		).toMatchObject({ title: "Key" });
		expect(
			only(
				'<div class="kg-card kg-file-card"><a href="/a.csv" download="a.csv"><div> <div class="kg-file-card-title"> Cats </div></div></a></div>',
			),
		).toMatchObject({ title: "Cats", about: "" });
	});

	it("puts the notes of a text before the works it names", () => {
		const pieces = piecesOf(
			'<p>Said[^1]</p><p>[^1]: So</p><ol class="references"><li>A book</li></ol>',
		);
		expect(pieces.map(({ kind }) => kind)).toStrictEqual(["html", "references"]);
		expect(pieces[0]).toMatchObject({ html: expect.stringContaining("footnotes") as string });
		expect(pieces[1]).toStrictEqual({ kind: "references", html: "<li>A book</li>" });
	});
});

const bubble = (inside: string) =>
	`<div class="conversation-conv-bubble conversation-conv-bubble--last">${inside}</div>`;

describe("a message in a conversation", () => {
	it("is marked where it begins with a Chinese bracket, whose left half is empty", () => {
		expect(html(bubble("<p>（粤语）各位好吗？</p><p>好（吗）</p><p> <b>「好」</b></p>"))).toBe(
			bubble("<p data-opens>（粤语）各位好吗？</p><p>好（吗）</p><p data-opens> <b>「好」</b></p>"),
		);
	});

	it("is the only place for that, and only its lines are", () => {
		const others = `<p>（粤语）</p>${bubble("<span>（粤语）</span><p>(ok)</p>")}`;
		expect(html(others)).toBe(others);
	});
});
