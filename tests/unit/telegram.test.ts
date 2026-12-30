import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { filmAddress, filmAsked, readTelegram, telegramPost } from "../../src/link/telegram";

const url = "https://t.me/somebody/12";
const P = "tgme_widget_message_";

/** The frame of a post, with only what is read from it. */
const frame = (inside: string) => `<html><body><div class="tgme_widget_message">
<div class="${P}user"><i class="${P}user_photo"><img src="https://cdn.test/face.jpg"></i></div>
<div class="${P}bubble"><a class="${P}bubble_logo"></a>
<div class="${P}author"><a class="${P}owner_name"><span>Some Body</span></a><i class="verified-icon"> ✔</i></div>
${inside}
<div class="${P}footer"><span class="${P}views">8.56M</span>
<span class="${P}meta"><span class="${P}from_author">An Author</span>
<a class="${P}date"><time datetime="2024-06-30T06:48:04+00:00">Jun 30</time></a></span></div>
</div></div></body></html>`;
const text = (html: string) => `<div class="${P}text">${html}</div>`;
const photo = (name: string, style: string) =>
	`<a class="${P}photo_wrap" style="${style};background-image:url('https://cdn.test/${name}.jpg')"><div class="${P}photo" style="padding-top:50%"></div></a>`;
const film = (file?: string) =>
	`<a class="${P}video_player"><i class="${P}video_thumb" style="background-image:url('https://cdn.test/still.jpg')"></i>
	<div class="${P}video_wrap" style="width:1080px;padding-top:125%">${file ? `<video src="${file}"></video>` : ""}</div></a>`;

function answer(body: string | Error, status = 200) {
	const asked = vi.fn<typeof fetch>();
	if (body instanceof Error) {
		asked.mockRejectedValue(body);
	} else {
		// One can only be read once.
		asked.mockImplementation(async (address, options) => {
			await new Request(address, options).text();
			return new Response(body, { status });
		});
	}
	vi.stubGlobal("fetch", asked);
	return asked;
}

const askedFor = async (which: number, change: Record<string, string> = {}) => {
	const params = new URL(await filmAddress(url, which), "https://blog.test").searchParams;
	for (const [name, value] of Object.entries(change)) {
		params.set(name, value);
	}
	return filmAsked(params);
};

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("a post at Telegram", () => {
	it("has what its frame says of it", async () => {
		const asked = answer(frame(text("Hello")));
		await expect(telegramPost(`${url}?single`)).resolves.toStrictEqual({
			name: "Some Body",
			channel: "somebody",
			face: "https://cdn.test/face.jpg",
			isVerified: true,
			shown: [],
			ratio: undefined,
			text: ["Hello"],
			preview: undefined,
			reactions: [],
			views: "8.56M",
			by: "An Author",
			day: new Date("2024-06-30T06:48:04Z"),
		});
		expect(asked.mock.calls[0]?.[0]).toBe(`${url}?embed=1`);
	});

	it("keeps how its words are set, and nothing else that is in them", () => {
		const post = readTelegram(
			frame(
				text(
					`<b>Bold <i>both</i></b><br/><i class="emoji"><b>👍</b></i><a href="https://a.test/" onclick="x()">there</a><a href="javascript:x()">no</a><script>x</script>`,
				),
			),
		);
		expect(post?.text).toStrictEqual([
			{ as: "b", inside: ["Bold ", { as: "i", inside: ["both"] }] },
			"\n",
			"👍",
			{ as: "a", inside: ["there"], href: "https://a.test/" },
			"no",
			"x",
		]);
	});

	it("has its pictures where the app has them", () => {
		const layer = `<div class="${P}grouped_wrap"><div class="${P}grouped_layer" style="width:400px;height:200px">${photo("one", "left:0px;top:0px;width:100px;height:200px")}${photo("two", "left:200px;top:50px;width:200px;height:100px")}</div></div>`;
		const post = readTelegram(frame(layer));
		expect(post?.ratio).toBe(2);
		expect(post?.shown).toStrictEqual([
			{ src: "https://cdn.test/one.jpg", ratio: 2, place: [0, 0, 25, 100] },
			{ src: "https://cdn.test/two.jpg", ratio: 2, place: [50, 25, 50, 50] },
		]);
		expect(readTelegram(frame(photo("one", "width:800px")))?.ratio).toBe(2);
	});

	it("knows a film that can be played here from one that cannot", () => {
		const post = readTelegram(frame(film() + film("https://cdn1.telesco.pe/file/a.mp4?token=1")));
		expect(post?.shown).toStrictEqual([
			{ src: "https://cdn.test/still.jpg", ratio: 0.8, isFilm: true },
			{ src: "https://cdn.test/still.jpg", ratio: 0.8, isFilm: true, film: 1 },
		]);
	});

	it("has the page it leads to, and what was made of it", () => {
		const post = readTelegram(
			frame(
				`${text("Hello")}<a class="${P}link_preview" href="https://a.test/"><div class="link_preview_site_name">A site</div><i class="link_preview_image" style="background-image:url('https://cdn.test/a.jpg');padding-top:50%"></i><div class="link_preview_title">A title</div></a>
				<div class="${P}reactions"><span class="tgme_reaction tgme_reaction_paid"><i class="icon"></i>542</span><span class="tgme_reaction"><i class="emoji"><b>🫡</b></i>12.4K</span><span class="tgme_reaction"><tg-emoji></tg-emoji>341K</span></div>`,
			),
		);
		expect(post?.preview).toStrictEqual({
			url: "https://a.test/",
			site: "A site",
			title: "A title",
			text: undefined,
			picture: { src: "https://cdn.test/a.jpg", ratio: 2 },
		});
		// The last is a sign somebody drew, and only its number is known.
		expect(post?.reactions).toStrictEqual([
			{ sign: "⭐", count: "542" },
			{ sign: "🫡", count: "12.4K" },
		]);
	});

	it.each([
		["has a poll", frame(`${text("Hello")}<div class="${P}poll">A or B</div>`)],
		["hides some words", frame(text("It is <tg-spoiler>him</tg-spoiler>"))],
		["is gone", frame(`<div class="${P}error">Post not found</div>`)],
		["is no post", "<html><body>Something else</body></html>"],
		["has nothing in it", frame("")],
	])("is left to Telegram if it %s", (_, html) => {
		expect(readTelegram(html)).toBeUndefined();
	});

	it("is left to Telegram if that does not answer", async () => {
		answer(new Error("too slow"));
		await expect(telegramPost(url)).resolves.toBeUndefined();
		answer("", 500);
		await expect(telegramPost(url)).resolves.toBeUndefined();
		const asked = answer("");
		await expect(telegramPost("https://t.me/somebody")).resolves.toBeUndefined();
		expect(asked).not.toHaveBeenCalled();
	});
});

describe("the file of a film", () => {
	it("is looked up when it is asked for", async () => {
		const file = "https://cdn1.telesco.pe/file/a.mp4?token=1";
		const asked = answer(frame(film() + film(file)));
		await expect(askedFor(1)).resolves.toBe(file);
		// Not from the frame that is kept for the page: the address in it may be over.
		expect(asked.mock.calls[0]?.[1]).toMatchObject({ cache: "no-store" });
		expect(asked.mock.calls[0]?.[1]).not.toHaveProperty("cf");
		await expect(askedFor(0)).resolves.toBeUndefined();
		await expect(askedFor(7)).resolves.toBeUndefined();
	});

	it("is only looked up for an address of this site, and only at Telegram", async () => {
		const asked = answer(frame(film("https://elsewhere.test/a.mp4")));
		await expect(askedFor(0, { url: "https://t.me/other/1" })).resolves.toBeUndefined();
		expect(asked).not.toHaveBeenCalled();
		await expect(askedFor(0)).resolves.toBeUndefined();
	});
});
