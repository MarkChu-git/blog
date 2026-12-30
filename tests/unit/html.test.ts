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
		expect(callout(color, "", "x")).toMatchObject({ kind: "callout", tone });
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
		["🐛", "red", "danger"],
	])("with %s in %s are a %s, without the sign", (sign, color, tone) => {
		expect(callout(color, sign, "x")).toMatchObject({ tone, sign: undefined });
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

	it("is left as it is when it leads nowhere", () => {
		const card = '<figure class="kg-card kg-bookmark-card"><a href="x">T</a></figure>';
		expect(only(card)).toStrictEqual({ kind: "html", html: card });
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

	it("leaves the table of a block of Inkstone's alone", () => {
		const block = '<div class="ink-block"><table><tbody><tr><td>1</td></tr></tbody></table></div>';
		expect(only(block)).toStrictEqual({ kind: "html", html: block });
	});

	it("knows a sound and a file", () => {
		expect(
			only(
				'<div class="kg-card kg-audio-card"><audio src="/media/a.mp3"></audio><div class="kg-audio-title">Key</div></div>',
			),
		).toStrictEqual({ kind: "sound", src: "/media/a.mp3", title: "Key" });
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

	it("puts the notes of a text before the works it names", () => {
		const pieces = piecesOf(
			'<p>Said[^1]</p><p>[^1]: So</p><ol class="references"><li>A book</li></ol>',
		);
		expect(pieces.map(({ kind }) => kind)).toStrictEqual(["html", "references"]);
		expect(pieces[0]).toMatchObject({ html: expect.stringContaining("footnotes") as string });
		expect(pieces[1]).toStrictEqual({ kind: "references", html: "<li>A book</li>" });
	});
});
