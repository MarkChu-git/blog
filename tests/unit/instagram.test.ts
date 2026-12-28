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
		answer(frame(`<script>f({"contextJSON":${JSON.stringify(context)},"a":1})</script>`));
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
