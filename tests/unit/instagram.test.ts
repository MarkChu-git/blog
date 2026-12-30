import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { instagramPost, piecesOf } from "../../src/link/instagram";
import type { LinkData } from "../../src/link/types";

const link = (more: Partial<LinkData> = {}): LinkData => ({
	url: "https://www.instagram.com/p/Cu-X/?igsh=1",
	kind: "post",
	site: "Instagram",
	title: "Some One on Instagram",
	...more,
});
const kept = link({
	said: '6,764 likes, 1 comment - some.one on September 29, 2021: "Kept". ',
	text: "Kept",
	cover: "https://elsewhere.test/kept.jpg",
});

/** The frame of a post, with only what is read from it. */
const frame = (more = "", type = "GraphImage") => `<html><body>
<div class="Embed" data-media-type="${type}">
<a class="Avatar"><img src="https://elsewhere.test/face.jpg?a=1&amp;b=2" /></a>
<a class="Username"><span class="UsernameText">some.one</span><i class="Sprite VerifiedSprite"></i></a>
<a class="Location">A place</a>
<img class="EmbeddedMediaImage" src="https://elsewhere.test/one.jpg" />
<div class="SocialProof"><a>4.3M likes</a></div>
<div class="Caption"><a class="CaptionUsername">some.one</a><br /><br />Hello <a>@other</a>!<br />#tag
<div class="CaptionComments"><a>View all 2,900 comments</a></div></div></div>${more}</body></html>`;

/** The same with what is beside it for its own script. */
const withContext = (context: unknown) =>
	frame(`f({"contextJSON":${JSON.stringify(JSON.stringify(context))}})`);

const node = (name: string, width: number) => ({
	node: {
		display_url: `https://elsewhere.test/${name}.jpg`,
		dimensions: { width, height: 1000 },
		is_video: name === "two",
	},
});

function answer(body: string | Error, status = 200) {
	const asked = vi.fn<typeof fetch>();
	if (body instanceof Error) {
		asked.mockRejectedValue(body);
	} else {
		asked.mockResolvedValue(new Response(body, { status }));
	}
	vi.stubGlobal("fetch", asked);
	return asked;
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("a post at Instagram", () => {
	it("has what its own frame says of it", async () => {
		const asked = answer(frame());
		await expect(instagramPost(kept)).resolves.toStrictEqual({
			user: "some.one",
			face: "https://elsewhere.test/face.jpg?a=1&b=2",
			isVerified: true,
			place: "A place",
			photos: [{ src: "https://elsewhere.test/one.jpg", isFilm: false }],
			likes: 4_300_000,
			comments: 2900,
			text: "Hello @other!\n#tag",
			day: new Date("2021-09-29T00:00:00Z"),
		});
		const [address, options] = asked.mock.calls[0] ?? [];
		expect(address).toBe("https://www.instagram.com/p/Cu-X/embed/captioned/");
		// It sends away whoever does not say what they are.
		expect(new Headers(options?.headers).get("User-Agent")).not.toBeNull();
	});

	it("has every picture, and their shapes", async () => {
		const context = JSON.stringify({
			gql_data: {
				shortcode_media: {
					display_url: "https://elsewhere.test/one.jpg",
					edge_media_to_comment: { count: 29 },
					edge_sidecar_to_children: { edges: [node("one", 800), node("two", 1000)] },
				},
			},
		});
		answer(frame(`f({"contextJSON":${JSON.stringify(context)},"a":1})`));
		const post = await instagramPost(link());
		expect(post?.photos).toStrictEqual([
			{ src: "https://elsewhere.test/one.jpg", isFilm: false, ratio: 0.8 },
			{ src: "https://elsewhere.test/two.jpg", isFilm: true, ratio: 1 },
		]);
		expect(post?.comments).toBe(29);
	});

	it("knows a film", async () => {
		answer(frame("", "GraphVideo"));
		const post = await instagramPost(link());
		expect(post?.photos[0]?.isFilm).toBe(true);
	});

	it("is asked for at Instagram again after a day", async () => {
		const asked = answer(frame());
		await instagramPost(kept);
		expect(asked.mock.calls[0]?.[1]).toMatchObject({
			cf: { cacheEverything: true, cacheTtlByStatus: { "200-299": 86_400 } },
			headers: { "User-Agent": expect.stringMatching(/^Mozilla\//u) as string },
		});
	});

	it.each([
		["https://www.instagram.com/reel/Cu-X/?igsh=1", "https://www.instagram.com/reel/Cu-X"],
		["https://instagram.com/tv/Cu_X", "https://instagram.com/tv/Cu_X"],
		["https://www.instagram.com/some.one/p/Cu-X/?a=1", "https://www.instagram.com/some.one/p/Cu-X"],
		["https://www.instagram.com/some.one", "https://www.instagram.com/some.one"],
		[
			"https://a.test/?to=https://www.instagram.com/p/Cu-X/?a=1",
			"https://a.test/?to=https://www.instagram.com/p/Cu-X/?a=1",
		],
	])("at %s is asked for at %s", async (url, page) => {
		const asked = answer(frame());
		await instagramPost(link({ url }));
		expect(asked.mock.calls[0]?.[0]).toBe(`${page}/embed/captioned/`);
	});

	it.each([
		["1 like, 0 comments - some.one on May 1, 2024: ", { likes: 1, comments: 0 }],
		[
			"4.3M likes, 2,900 comments - some.one on May 1, 2024: ",
			{ likes: 4_300_000, comments: 2900 },
		],
		["12K likes, 1 comment - some.one on May 1, 2024", { likes: 12_000, comments: 1 }],
		["2B likes, 15 comments - some.one on May 1, 2024", { likes: 2_000_000_000, comments: 15 }],
	])("was counted when its card was made: %s", async (said, counted) => {
		answer("", 429);
		await expect(instagramPost(link({ ...kept, said }))).resolves.toMatchObject({
			user: "some.one",
			day: new Date("2024-05-01T00:00:00Z"),
			...counted,
		});
	});

	it("is not counted from what only somebody quotes", async () => {
		answer("", 429);
		const said = "They said: 7 likes, 1 comment - some.one on May 1, 2024";
		await expect(instagramPost(link({ ...kept, said }))).resolves.toBeUndefined();
	});

	it("without words has none", async () => {
		answer("", 429);
		const post = await instagramPost(link({ ...kept, text: undefined }));
		expect(post?.text).toBe("");
	});

	it("has its words in one line where they are in one", async () => {
		answer(frame().replace("Hello <a>@other</a>!", "<span>Hello <a>@<b>other</b></a>!</span>"));
		const post = await instagramPost(link());
		expect(post?.text).toBe("Hello @other!\n#tag");
	});

	it("is not what an error says", async () => {
		answer(frame(), 500);
		const post = await instagramPost(kept);
		expect(post?.text).toBe("Kept");
	});

	/** A frame with no more in it than whose it is. */
	const bare =
		'<html><body><i>2</i><img src="https://elsewhere.test/logo.png"><span class="UsernameText"> some.one\n</span></body></html>';

	it("has only what its frame has, and the picture that was kept", async () => {
		answer(bare);
		const cover = "https://elsewhere.test/kept.jpg";
		await expect(instagramPost(link({ cover }))).resolves.toStrictEqual({
			user: "some.one",
			face: undefined,
			isVerified: false,
			place: undefined,
			photos: [{ src: cover, isFilm: false }],
			likes: undefined,
			comments: undefined,
			text: "",
			day: undefined,
		});
	});

	it("is left to Instagram without a picture", async () => {
		answer(bare);
		await expect(instagramPost(link())).resolves.toBeUndefined();
	});

	it("has its picture where nothing says what kind it is", async () => {
		answer(`${bare}<img class="EmbeddedMediaImage" src="https://elsewhere.test/one.jpg">`);
		const post = await instagramPost(link());
		expect(post?.photos).toStrictEqual([{ src: "https://elsewhere.test/one.jpg", isFilm: false }]);
	});

	it("has its one picture from beside the frame, and the comments from in it", async () => {
		answer(
			withContext({
				gql_data: { shortcode_media: { display_url: "https://elsewhere.test/large.jpg" } },
			}),
		);
		const post = await instagramPost(link());
		expect(post?.photos).toStrictEqual([
			{ src: "https://elsewhere.test/large.jpg", isFilm: false, ratio: undefined },
		]);
		expect(post?.comments).toBe(2900);
	});

	it("has the picture of the frame where nothing is beside it", async () => {
		answer(withContext({}));
		const post = await instagramPost(link());
		expect(post?.photos).toStrictEqual([{ src: "https://elsewhere.test/one.jpg", isFilm: false }]);
	});

	it.each([
		["nobody answers", new Error("too slow"), 200],
		["it wants no servers", "", 429],
		["the post is gone", '<div class="EmbedBrokenMedia">The link may be broken</div>', 200],
	])("has what Inkstone kept when %s", async (_why, body, status) => {
		answer(body, status);
		await expect(instagramPost(kept)).resolves.toMatchObject({
			user: "some.one",
			isVerified: false,
			photos: [{ src: "https://elsewhere.test/kept.jpg", isFilm: false }],
			likes: 6764,
			comments: 1,
			text: "Kept",
		});
		answer(body, status);
		await expect(instagramPost(link())).resolves.toBeUndefined();
	});
});

describe("a caption", () => {
	it("leads to the people and tags in it", () => {
		expect(piecesOf("By @some.one. #日落 a@b.test #1")).toStrictEqual([
			{ text: "By " },
			{ text: "@some.one", href: "https://www.instagram.com/some.one/" },
			{ text: ". " },
			{
				text: "#日落",
				href: "https://www.instagram.com/explore/tags/%E6%97%A5%E8%90%BD/",
			},
			{ text: " a@b.test " },
			{ text: "#1", href: "https://www.instagram.com/explore/tags/1/" },
			{ text: "" },
		]);
	});
});
