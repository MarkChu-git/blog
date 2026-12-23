import { describe, expect, it, vi } from "vite-plus/test";

import { decodePage, readPage } from "../../plugins/blog-blocks/src/link/page";
import { oembedFor, resolveLink, withoutSite } from "../../plugins/blog-blocks/src/link/resolve";
import { fillLinks } from "../../plugins/blog-blocks/src/link/save";
import { linkOf } from "../../plugins/blog-blocks/src/link/show";
import { knownSite, readUrl } from "../../plugins/blog-blocks/src/link/sites";
import type { LinkBlock } from "../../plugins/blog-blocks/src/link/types";

type Answers = Record<string, string | object>;
type Context = Parameters<typeof fillLinks>[1];

const block = (id: string): LinkBlock => ({ _type: "linkcard", id });

type Fetch = (address: string) => Promise<Response>;

/** The web as these tests know it: pages by address, objects as JSON, everything else is a 404. */
const web = (answers: Answers) =>
	vi.fn<Fetch>((address) => {
		const [, answer] = Object.entries(answers).find(([at]) => address.startsWith(at)) ?? [];
		if (answer === undefined) {
			return Promise.resolve(new Response("", { status: 404 }));
		}
		return Promise.resolve(
			typeof answer === "string"
				? new Response(answer, { headers: { "content-type": "text/html; charset=utf-8" } })
				: Response.json(answer),
		);
	});

const look = (address: string, answers: Answers) =>
	resolveLink(address, {
		fetch: web(answers),
		keep: (src) => Promise.resolve({ src }),
		locale: "en",
	});

const playerOf = (address: string) => {
	const url = readUrl(address);
	return url && knownSite(url).player?.src;
};

describe("players that follow from the address", () => {
	it.each([
		["https://youtu.be/dQw4w9WgXcQ?si=x", "youtube-nocookie.com/embed/dQw4w9WgXcQ"],
		["https://www.youtube.com/shorts/dQw4w9WgXcQ", "youtube-nocookie.com/embed/dQw4w9WgXcQ"],
		["https://www.bilibili.com/video/BV1GJ411x7h7", "bvid=BV1GJ411x7h7"],
		["https://vimeo.com/76979871", "player.vimeo.com/video/76979871"],
		["https://music.apple.com/us/album/a/1?i=2", "embed.music.apple.com/us/album/a/1?i=2"],
		["https://open.spotify.com/intl-de/track/11dFgh", "open.spotify.com/embed/track/11dFgh"],
		["https://music.163.com/#/song?id=186016", "id=186016"],
		["https://www.figma.com/design/abc/Name", "figma.com"],
		["https://www.google.com/maps/place/West+Lake/@30.24,120.13,14z", "ll=30.24%2C120.13&z=14"],
	])("%s", (address, part) => {
		const src = playerOf(address);
		expect(src).toContain(part);
		expect(src).toMatch(/^https:\/\//u);
	});

	it("has none for a page, and none for what is not a web address", () => {
		expect(playerOf("https://example.com/video")).toBeUndefined();
		for (const text of [
			"javascript:alert(1)",
			"data:text/html,x",
			"file:///etc/passwd",
			"  ",
			"a b",
		]) {
			expect(readUrl(text), text).toBeUndefined();
		}
	});
});

describe("the list of sites that can be asked", () => {
	it.each([
		["https://www.youtube.com/watch?v=dQw4w9WgXcQ", "https://www.youtube.com/oembed"],
		["https://soundcloud.com/forss/flickermood", "https://soundcloud.com/oembed"],
		["https://www.flickr.com/photos/a/1", "https://www.flickr.com/services/oembed"],
	])("finds where to ask about %s", (address, ask) => {
		expect(oembedFor(new URL(address))).toContain(ask);
	});

	it("does not ask about others", () => {
		expect(oembedFor(new URL("https://example.com/https://soundcloud.com/a/b"))).toBeUndefined();
	});
});

describe("reading a page", () => {
	it("takes the names from the head and leaves the body alone", () => {
		const page = readPage(
			`<head><title>A &amp; B</title><meta property="og:title" content="It&#39;s"></head><body><meta property="og:title" content="no"><title>no</title></body>`,
		);
		expect(page.title).toBe("A & B");
		expect(page.meta.get("og:title")).toBe("It's");
	});

	it("reads Chinese pages in their old encoding", () => {
		// 中文 in GBK, named only by the page itself.
		const bytes = new Uint8Array([
			...new TextEncoder().encode(`<meta charset="gbk"><title>`),
			214,
			208,
			206,
			196,
			...new TextEncoder().encode("</title>"),
		]);
		expect(readPage(decodePage(bytes.buffer, "text/html")).title).toBe("中文");
	});

	it.each([
		["A song - Spotify", ["Spotify"], "A song"],
		["标题 - 少数派", ["少数派"], "标题"],
		["Nothing to cut - here", ["Spotify"], "Nothing to cut - here"],
		["Spotify", ["Spotify"], "Spotify"],
	])("takes the name of the site off %s", (title, names, rest) => {
		expect(withoutSite(title, names)).toBe(rest);
	});
});

describe("looking up a link", () => {
	it("knows a song by its page, its cover and its player", async () => {
		const address = "https://music.apple.com/us/album/a/1?i=2";
		const link = await look(address, {
			"https://music.apple.com/api/oembed": {
				title: "The album",
				author_name: "Somebody",
				provider_name: "Apple Music",
				thumbnail_url: "https://is1-ssl.mzstatic.com/300.jpg",
			},
			[address]: `<meta name="apple:title" content="The song"><meta property="og:image" content="https://wide.example/1200.jpg"><link rel="alternate" type="application/json+oembed" href="https://music.apple.com/api/oembed?url=x">`,
		});
		expect(link).toMatchObject({
			kind: "sound",
			site: "Apple Music",
			title: "The song",
			author: "Somebody",
			cover: { src: "https://is1-ssl.mzstatic.com/300.jpg" },
		});
		expect(link?.player?.src).toContain("https://embed.music.apple.com/");
	});

	it("quotes a post with who said it and when", async () => {
		const address = "https://twitter.com/jack/status/20";
		const ask = oembedFor(new URL(address)) ?? "";
		const link = await look(address, {
			[ask.split("?")[0] ?? ""]: {
				author_name: "jack",
				provider_name: "X",
				html: `<blockquote><p lang="en">just setting up<br>my twttr</p>&mdash; jack (@jack) <a href="https://twitter.com/jack/status/20">March 21, 2006</a></blockquote><script src="x"></script>`,
			},
		});
		expect(link).toMatchObject({ kind: "post", site: "X", author: "jack" });
		expect(link?.text).toMatch(/^just setting up\s+my twttr$/u);
		expect(link?.date).toBe("2006-03-21T00:00:00.000Z");
		expect(link?.player).toBeUndefined();
	});

	it("makes a card of any page, with its picture over https", async () => {
		const link = await look("example.com/post", {
			"https://example.com/post": `<title>x</title><meta property="og:site_name" content="Example"><meta property="og:title" content="A post | Example"><meta property="og:description" content="About it"><meta property="og:image" content="http://example.com/a.png">`,
		});
		expect(link).toMatchObject({
			kind: "page",
			site: "Example",
			title: "A post",
			text: "About it",
			cover: { src: "https://example.com/a.png" },
		});
	});

	it("has nothing to say when nobody answers, or only a login page does", async () => {
		await expect(look("https://example.com/", {})).resolves.toBeUndefined();
		await expect(
			look("https://www.threads.net/@a/post/1", {
				"https://www.threads.net/": `<meta property="og:title" content="Threads • Log in">`,
			}),
		).resolves.toBeUndefined();
	});
});

describe("what is shown of a block", () => {
	const id = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
	const link = { from: id, url: id, kind: "video", site: "YouTube", title: "Found" } as const;

	it("uses what was found, and the writer's own words before it", () => {
		expect(linkOf({ _type: "linkcard", id, link })?.title).toBe("Found");
		expect(linkOf({ _type: "linkcard", id, link, title: " Mine " })?.title).toBe("Mine");
		expect(linkOf({ _type: "linkcard", id, link, title: " " })?.title).toBe("Found");
	});

	it("falls back to the address, player included, for a link that was changed or never found", () => {
		const shown = linkOf({ _type: "linkcard", id, link: { ...link, from: "https://example.com" } });
		expect(shown?.title).toContain("youtube.com");
		expect(shown?.player?.src).toContain("dQw4w9WgXcQ");
		expect(linkOf({ _type: "linkcard", id: "not a link" })).toBeUndefined();
		expect(linkOf({ _type: "linkcard" })).toBeUndefined();
	});

	it.each([
		["http://old.example.cn/%C4%E3%BA%C3.html", "old.example.cn/%C4%E3%BA%C3.html"],
		["https://example.com/100%", "example.com/100%"],
		["https://example.com/%E4%BD%A0%E5%A5%BD", "example.com/你好"],
	])("shows %s by its address, whatever its letters are", (address, title) => {
		expect(linkOf({ _type: "linkcard", id: address })?.title).toBe(title);
	});

	it("does not trust a stored address that is a script", () => {
		const evil = { ...link, url: "javascript:alert(1)" };
		expect(linkOf({ _type: "linkcard", id, link: evil })?.url).toBe(id);
		const player = { src: "javascript:alert(1)" };
		expect(linkOf({ _type: "linkcard", id, link: { ...link, player } })?.player?.src).toMatch(
			/^https:/u,
		);
	});
});

const PAGE = `<title>Hello</title><meta property="og:image" content="https://example.com/a.png">`;

const ONE = { "https://example.com/post": PAGE };

function context(answers: Answers) {
	const store = new Map<string, { value: unknown; revision: string }>();
	const pages = web(answers);
	const fetch = vi.fn<Fetch>((address) =>
		address.endsWith(".png")
			? Promise.resolve(new Response("png", { headers: { "content-type": "image/png" } }))
			: pages(address),
	);
	const upload = vi.fn<() => Promise<{ mediaId: string; storageKey: string; url: string }>>(() =>
		Promise.resolve({ mediaId: "m1", storageKey: "k", url: "/media/k" }),
	);
	const remove = vi.fn<(id: string) => Promise<boolean>>(() => Promise.resolve(true));
	const kept = { current: true, width: 1200 };
	const ctx = {
		http: { fetch },
		kv: {
			getVersioned: (key: string) => Promise.resolve(store.get(key) ?? null),
			compareAndSet: (key: string, expected: string | null, value: unknown) => {
				const last = store.get(key)?.revision ?? null;
				const applied = last === expected;
				if (applied) {
					store.set(key, { value: structuredClone(value), revision: `${String(last)}+` });
				}
				return Promise.resolve({ applied });
			},
		},
		log: { warn: vi.fn<() => void>() },
		media: {
			upload,
			delete: remove,
			get: () => Promise.resolve(kept.current ? { width: kept.width, height: 630 } : null),
		},
	};
	return { ctx: ctx as unknown as Context, fetch, upload, remove, kept };
}

describe("saving an entry", () => {
	it("fills links wherever they are, with the picture in the site's own library", async () => {
		const { ctx } = context(ONE);
		const own = block("https://example.com/post");
		const nested = block("https://example.com/post");
		await fillLinks(
			{ title: "x", content: [own, { _type: "columns", columns: [{ content: [nested] }] }] },
			ctx,
		);
		for (const { link } of [own, nested]) {
			expect(link).toMatchObject({
				title: "Hello",
				cover: { id: "m1", src: "/media/k", width: 1200, height: 630 },
			});
		}
	});

	it("asks once, however often the editor saves", async () => {
		const { ctx, fetch, upload } = context(ONE);
		await fillLinks(
			{ content: [block("https://example.com/post"), block("https://example.com/post")] },
			ctx,
		);
		const asked = fetch.mock.calls.length;
		const saved = upload.mock.calls.length;
		expect(saved).toBe(1);
		const again = block("https://example.com/post");
		await fillLinks({ content: [again] }, ctx);
		expect(again.link?.title).toBe("Hello");
		expect(fetch).toHaveBeenCalledTimes(asked);
		expect(upload).toHaveBeenCalledTimes(saved);
	});

	it("keeps one picture when two saves look at the same time", async () => {
		const { ctx, upload, remove } = context(ONE);
		upload.mockResolvedValueOnce({ mediaId: "m0", storageKey: "k0", url: "/media/k0" });
		const both = [block("https://example.com/post"), block("https://example.com/post")];
		await Promise.all(both.map((one) => fillLinks({ content: [one] }, ctx)));
		expect(upload).toHaveBeenCalledTimes(2);
		const shown = new Set(both.map(({ link }) => link?.cover?.id));
		expect(shown.size).toBe(1);
		// Both entries show the one, and the other is gone.
		expect(new Set([...shown, ...remove.mock.calls.flat()])).toStrictEqual(new Set(["m0", "m1"]));
	});

	it("asks again when the picture was deleted from the library", async () => {
		const { ctx, upload, kept } = context(ONE);
		await fillLinks({ content: [block("https://example.com/post")] }, ctx);
		kept.current = false;
		await fillLinks({ content: [block("https://example.com/post")] }, ctx);
		expect(upload).toHaveBeenCalledTimes(2);
	});

	it("does not keep the empty pixel some send where there is no picture", async () => {
		const { ctx, remove, kept } = context(ONE);
		kept.width = 1;
		const own = block("https://example.com/post");
		await fillLinks({ content: [own] }, ctx);
		expect(own.link?.title).toBe("Hello");
		expect(own.link?.cover).toBeUndefined();
		expect(remove).toHaveBeenCalledWith("m1");
	});

	it("leaves an entry without links, and links that are filled, as they are", async () => {
		const { ctx, fetch } = context(ONE);
		const id = "https://example.com/post";
		const link = { from: id, url: id, kind: "page", site: "e", title: "t" } as const;
		await expect(fillLinks({ content: [{ _type: "block" }], n: null }, ctx)).resolves.toBe(false);
		await expect(fillLinks({ content: [{ ...block(id), link }] }, ctx)).resolves.toBe(false);
		expect(fetch).not.toHaveBeenCalled();
	});

	it("never stops a save: a link nobody answers for stays a link", async () => {
		const { ctx } = context({});
		const dead = block("https://example.com/gone");
		await expect(fillLinks({ content: [dead] }, ctx)).resolves.toBe(true);
		expect(dead.link).toBeUndefined();
		expect(linkOf(dead)?.title).toBe("example.com/gone");
	});
});
