import { describe, expect, it } from "vite-plus/test";

import { hostName, knownSite, placeOf, readUrl } from "../../src/link/sites";
import type { LinkKind, Player } from "../../src/link/types";

const WIDE = 16 / 9;
const TALL = 9 / 16;

const at = (address: string) => knownSite(new URL(address));
const srcOf = (address: string) => at(address).player?.src;
const wide = (src: string): Player => ({ src, starts: "autoplay=1", ratio: WIDE });
const tall = (src: string): Player => ({ src, starts: "autoplay=1", ratio: TALL });
const tube = (rest: string) => `https://www.youtube-nocookie.com/embed/${rest}`;
const map = (query: string): Player => ({
	src: `https://maps.google.com/maps?${query}`,
	ratio: 1.5,
	turns: true,
});
const post = (src: string, more: Partial<Player> = {}): Player => ({ src, grows: true, ...more });
const tweet = (id: string) =>
	post(`https://platform.twitter.com/embed/Tweet.html?id=${id}&dnt=true&theme={theme}`, {
		scheme: "light",
	});
const telegram = (which: string) =>
	post(`https://t.me/${which}?embed=1&dark={dark}`, { scheme: "light dark" });
const reddit = (path: string) => post(`https://embed.reddit.com${path}/?embed=true&theme={theme}`);

describe("whose site it is", () => {
	it.each<[string, LinkKind, string | undefined]>([
		["https://youtube.com/watch?v=dQw4w9WgXcQ", "video", "YouTube"],
		["https://m.youtube.com/watch?v=dQw4w9WgXcQ", "video", "YouTube"],
		["https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ", "video", "YouTube"],
		["https://youtu.be/dQw4w9WgXcQ", "video", "YouTube"],
		["https://bilibili.com/video/BV1GJ411x7h7", "video", "Bilibili"],
		["https://www.bilibili.com/video/BV1GJ411x7h7", "video", "Bilibili"],
		["https://vimeo.com/76979871", "video", "Vimeo"],
		["https://player.vimeo.com/video/76979871", "video", "Vimeo"],
		["https://v.qq.com/x/page/a1b2.html", "video", "腾讯视频"],
		["https://youku.com/v_show/id_XNDA=.html", "video", "优酷"],
		["https://v.youku.com/v_show/id_XNDA=.html", "video", "优酷"],
		["https://douyin.com/video/12", "video", "抖音"],
		["https://www.douyin.com/video/12", "video", "抖音"],
		["https://tiktok.com/@a/video/12", "video", "TikTok"],
		["https://www.tiktok.com/@a/video/12", "video", "TikTok"],
		["https://twitch.tv/somebody", "video", "Twitch"],
		["https://www.twitch.tv/somebody", "video", "Twitch"],
		["https://loom.com/share/e5b8", "video", "Loom"],
		["https://www.loom.com/share/e5b8", "video", "Loom"],
		["https://ted.com/talks/some_body", "video", "TED"],
		["https://www.ted.com/talks/some_body", "video", "TED"],
		["https://streamable.com/moo", "video", undefined],
		["https://nicovideo.jp/watch/sm9", "video", "ニコニコ動画"],
		["https://www.nicovideo.jp/watch/sm9", "video", "ニコニコ動画"],
		["https://nico.ms/sm9", "video", "ニコニコ動画"],
		["https://music.apple.com/us/album/a/1", "sound", "Apple Music"],
		["https://classical.music.apple.com/us/album/1", "sound", "Apple Music"],
		["https://podcasts.apple.com/us/podcast/a/id1", "sound", "Apple Podcasts"],
		["https://open.spotify.com/track/1a", "sound", "Spotify"],
		["https://soundcloud.com/a/b", "sound", "SoundCloud"],
		["https://m.soundcloud.com/a/b", "sound", "SoundCloud"],
		["https://music.163.com/song?id=1", "sound", "网易云音乐"],
		["https://y.music.163.com/m/song?id=1", "sound", "网易云音乐"],
		["https://y.qq.com/n/ryqq/songDetail/0039", "sound", "QQ音乐"],
		["https://i.y.qq.com/v8/playsong.html", "sound", "QQ音乐"],
		["https://deezer.com/track/1", "sound", "Deezer"],
		["https://www.deezer.com/track/1", "sound", "Deezer"],
		["https://tidal.com/track/1", "sound", "TIDAL"],
		["https://listen.tidal.com/track/1", "sound", "TIDAL"],
		["https://xiaoyuzhoufm.com/episode/1", "sound", "小宇宙"],
		["https://www.xiaoyuzhoufm.com/episode/1", "sound", "小宇宙"],
		["https://mixcloud.com/a/b/", "sound", "Mixcloud"],
		["https://www.mixcloud.com/a/b/", "sound", "Mixcloud"],
		["https://bandcamp.com/a", "sound", undefined],
		["https://somebody.bandcamp.com/album/a", "sound", undefined],
		["https://castbox.fm/episode/1", "sound", undefined],
		["https://figma.com/design/abc/Name", "frame", "Figma"],
		["https://www.figma.com/design/abc/Name", "frame", "Figma"],
		["https://codepen.io/ada/pen/abc", "frame", "CodePen"],
		["https://codesandbox.io/s/abc", "frame", "CodeSandbox"],
		["https://stackblitz.com/edit/abc", "frame", "StackBlitz"],
		["https://sketchfab.com/models/0123456789abcdef0123456789abcdef", "frame", "Sketchfab"],
		["https://www.sketchfab.com/models/0123456789abcdef0123456789abcdef", "frame", "Sketchfab"],
		["https://desmos.com/calculator/pxdn", "frame", "Desmos"],
		["https://www.desmos.com/calculator/pxdn", "frame", "Desmos"],
		["https://store.steampowered.com/app/730", "game", "Steam"],
		["https://maps.google.com/?q=a", "frame", "Google Maps"],
		["https://maps.google.co.uk/?q=a", "frame", "Google Maps"],
		["https://www.google.co.uk/maps?q=a", "frame", "Google Maps"],
		["https://www.google.de/maps/place/a", "frame", "Google Maps"],
		["https://x.com/jack/status/20", "post", "X"],
		["https://mobile.twitter.com/jack/status/20", "post", "X"],
		["https://bsky.app/profile/a.test/post/1", "post", "Bluesky"],
		["https://threads.com/@a/post/1", "post", "Threads"],
		["https://www.threads.net/@a/post/1", "post", "Threads"],
		["https://instagram.com/p/1/", "post", "Instagram"],
		["https://www.instagram.com/p/1/", "post", "Instagram"],
		["https://t.me/telegram/83", "post", "Telegram"],
		["https://telegram.me/telegram/83", "post", "Telegram"],
		["https://reddit.com/r/a/comments/z1", "post", "Reddit"],
		["https://old.reddit.com/r/a/comments/z1", "post", "Reddit"],
		["https://weibo.com/1/a", "post", undefined],
		["https://m.weibo.cn/1/a", "post", undefined],
	])("%s: a %s of %s", (address, kind, name) => {
		const known = at(address);
		expect(known.kind).toBe(kind);
		expect(known.name).toBe(name);

		// The same path at whoever has put that name before their own is a page like any other.
		const url = new URL(address);
		url.hostname += ".4you.example";
		expect(knownSite(url)).toStrictEqual({});
	});

	it.each([
		"https://maps.google.evil.example/maps?q=a",
		"https://www.google.evil.example/maps?q=a",
		"https://notyoutube.com/watch?v=dQw4w9WgXcQ",
		"https://notyoutu.be/dQw4w9WgXcQ",
		"https://notbilibili.com/video/BV1GJ411x7h7",
		"https://notvimeo.com/76979871",
		"https://tv.qq.com/x/page/a1b2.html",
		"https://www.v.qq.com/x/page/a1b2.html",
		"https://notyouku.com/v_show/id_XNDA=.html",
		"https://notdouyin.com/video/12",
		"https://nottiktok.com/@a/video/12",
		"https://nottwitch.tv/somebody",
		"https://bloom.com/share/e5b8",
		"https://busted.com/talks/some_body",
		"https://notstreamable.com/moo",
		"https://notnicovideo.jp/watch/sm9",
		"https://unico.ms/sm9",
		"https://notmusic.apple.com/us/album/a/1",
		"https://notpodcasts.apple.com/us/podcast/a/id1",
		"https://reopen.spotify.com/track/1a",
		"https://notsoundcloud.com/a/b",
		"https://notmusic.163.com/song?id=1",
		"https://my.qq.com/n/ryqq/songDetail/0039",
		"https://notdeezer.com/track/1",
		"https://nottidal.com/track/1",
		"https://notxiaoyuzhoufm.com/episode/1",
		"https://remixcloud.com/a/b/",
		"https://notbandcamp.com/album/a",
		"https://notfigma.com/design/abc/Name",
		"https://notcodepen.io/ada/pen/abc",
		"https://notcodesandbox.io/s/abc",
		"https://notstackblitz.com/edit/abc",
		"https://notsketchfab.com/models/0123456789abcdef0123456789abcdef",
		"https://notdesmos.com/calculator/pxdn",
		"https://bookstore.steampowered.com/app/730",
		"https://notmaps.google.com/?q=a",
		"https://maps.google.c0m/?q=a",
		"https://awww.google.com/maps?q=a",
		"https://www.google.com/about/maps",
		"https://www.google.com/mapsandmore?q=a",
		"https://netflix.com/jack/status/20",
		"https://notbsky.app/profile/a.test/post/1",
		"https://notthreads.com/@a/post/1",
		"https://notinstagram.com/p/1/",
		"https://chat.me/telegram/83",
		"https://notreddit.com/r/a/comments/z1",
		"https://notweibo.com/1/a",
	])("%s is of somebody else", (address) => {
		expect(at(address)).toStrictEqual({});
	});
});

describe("a film", () => {
	it.each<[string, Player]>([
		["https://www.youtube.com/watch?v=dQw4w9WgXcQ", wide(tube("dQw4w9WgXcQ"))],
		["https://www.youtube.com/embed/dQw4w9WgXcQ", wide(tube("dQw4w9WgXcQ"))],
		["https://www.youtube.com/live/dQw4w9WgXcQ", wide(tube("dQw4w9WgXcQ"))],
		["https://www.youtube.com/v/dQw4w9WgXcQ", wide(tube("dQw4w9WgXcQ"))],
		["https://youtu.be/dQw4w9WgXcQ?si=x", wide(tube("dQw4w9WgXcQ"))],
		["https://www.youtu.be/dQw4w9WgXcQ", wide(tube("dQw4w9WgXcQ"))],
		// A short one is upright.
		["https://www.youtube.com/shorts/dQw4w9WgXcQ", tall(tube("dQw4w9WgXcQ"))],
		// A list plays from its first film, or from the one that was looked at.
		["https://www.youtube.com/playlist?list=PL12", wide(tube("videoseries?list=PL12"))],
		["https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL12", wide(tube("dQw4w9WgXcQ?list=PL12"))],
		[
			"https://bilibili.com/video/BV1GJ411x7h7",
			wide(
				"https://player.bilibili.com/player.html?isOutside=true&bvid=BV1GJ411x7h7&p=1&autoplay=0",
			),
		],
		[
			"https://bilibili.com/video/av170001?p=3",
			wide("https://player.bilibili.com/player.html?isOutside=true&aid=170001&p=3&autoplay=0"),
		],
		[
			"https://bilibili.com/video/av1?p=1%26autoplay%3D1",
			wide(
				"https://player.bilibili.com/player.html?isOutside=true&aid=1&p=1%26autoplay%3D1&autoplay=0",
			),
		],
		["https://vimeo.com/76979871", wide("https://player.vimeo.com/video/76979871?dnt=1")],
		// One that is not listed has a second word that opens it.
		[
			"https://vimeo.com/76979871/8272103f6e",
			wide("https://player.vimeo.com/video/76979871?dnt=1&h=8272103f6e"),
		],
		[
			"https://player.vimeo.com/video/76979871",
			wide("https://player.vimeo.com/video/76979871?dnt=1"),
		],
		["https://v.qq.com/x/page/a1b2.html", wide("https://v.qq.com/txp/iframe/player.html?vid=a1b2")],
		[
			"https://v.qq.com/x/cover/mzc00/a1b2.html",
			wide("https://v.qq.com/txp/iframe/player.html?vid=a1b2"),
		],
		// The players of these two begin when they are told to by nobody but the reader.
		[
			"https://v.youku.com/v_show/id_XNDA=.html",
			{ src: "https://player.youku.com/embed/XNDA=", ratio: WIDE },
		],
		[
			"https://www.ted.com/talks/some_body?a=1",
			{ src: "https://embed.ted.com/talks/some_body", ratio: WIDE },
		],
		["https://www.douyin.com/video/7123", tall("https://open.douyin.com/player/video?vid=7123")],
		["https://www.tiktok.com/@a/video/7123", tall("https://www.tiktok.com/player/v1/7123")],
		["https://www.loom.com/share/e5b8", wide("https://www.loom.com/embed/e5b8")],
		["https://www.loom.com/embed/e5b8", wide("https://www.loom.com/embed/e5b8")],
		["https://streamable.com/moo", wide("https://streamable.com/e/moo")],
		["https://streamable.com/e/moo", wide("https://streamable.com/e/moo")],
		["https://www.nicovideo.jp/watch/sm9", wide("https://embed.nicovideo.jp/watch/sm9")],
		["https://www.nicovideo.jp/watch/nm12", wide("https://embed.nicovideo.jp/watch/nm12")],
		["https://www.nicovideo.jp/watch/so12", wide("https://embed.nicovideo.jp/watch/so12")],
		[
			"https://www.nicovideo.jp/watch/1397552685",
			wide("https://embed.nicovideo.jp/watch/1397552685"),
		],
	])("%s", (address, player) => {
		expect(at(address).player).toStrictEqual(player);
	});

	it.each([
		["t=90", 90],
		["t=90s", 90],
		["t=2m", 120],
		["t=1h2m3s", 3723],
		["t=10h20m30s", 37_230],
		["start=15", 15],
	])("at YouTube begins where the address says: %s", (when, start) => {
		expect(srcOf(`https://www.youtube.com/watch?v=dQw4w9WgXcQ&${when}`)).toBe(
			tube(`dQw4w9WgXcQ?start=${start}`),
		);
	});

	it.each(["t=0", "t=", "t=soon", "t=in1m", "t=1m-", "t=1x"])(
		"at YouTube begins at its beginning otherwise: %s",
		(when) => {
			expect(srcOf(`https://www.youtube.com/watch?v=dQw4w9WgXcQ&${when}`)).toBe(
				tube("dQw4w9WgXcQ"),
			);
		},
	);

	it.each([
		"https://www.youtube.com/",
		"https://www.youtube.com/@somebody",
		// The first word is a film only at the short address.
		"https://www.youtube.com/trending",
		"https://www.youtube.com/a/embed/dQw4w9WgXcQ",
		"https://www.youtube.com/embed/abc",
		"https://youtu.be/abc",
		"https://youtu.be/a/dQw4w9WgXcQ",
		"https://www.bilibili.com/",
		"https://www.bilibili.com/video/",
		"https://www.bilibili.com/list/video/BV1GJ411x7h7",
		"https://www.bilibili.com/read/cv12",
		"https://vimeo.com/features/12",
		"https://vimeo.com/channels",
		"https://v.qq.com/x/page/",
		"https://v.qq.com/x/list/a1b2.html",
		"https://v.youku.com/list",
		"https://www.douyin.com/user/12",
		"https://www.tiktok.com/@a",
		"https://www.loom.com/pricing",
		"https://www.loom.com/a/share/e5b8",
		"https://www.ted.com/speakers/some_body",
		"https://www.ted.com/a/talks/some_body",
		"https://streamable.com/",
		"https://streamable.com/a/moo",
		"https://streamable.com/moo/more",
		"https://www.nicovideo.jp/ranking",
		"https://www.nicovideo.jp/watch/sm9/comments",
	])("is not at %s, which is a page like any other", (address) => {
		expect(at(address)).toMatchObject({ kind: undefined, player: undefined });
	});
});

describe("twitch", () => {
	const channel = (what: string): Player => ({
		src: `https://player.twitch.tv/?${what}&parent={host}&autoplay=false`,
		starts: "autoplay=true",
		ratio: WIDE,
	});
	const clip: Player = {
		src: "https://clips.twitch.tv/embed?clip=Ab-c&parent={host}&autoplay=false",
		starts: "autoplay=true",
		ratio: WIDE,
	};

	it.each<[string, Player]>([
		["https://www.twitch.tv/videos/12", channel("video=12")],
		["https://www.twitch.tv/somebody", channel("channel=somebody")],
		["https://www.twitch.tv/somebody/", channel("channel=somebody")],
		["https://clips.twitch.tv/Ab-c", clip],
		["https://www.twitch.tv/somebody/clip/Ab-c", clip],
	])("plays %s", (address, player) => {
		expect(at(address).player).toStrictEqual(player);
	});

	it.each([
		"https://www.twitch.tv/",
		"https://clips.twitch.tv/",
		"https://www.twitch.tv/somebody/about",
		"https://www.twitch.tv/directory/somebody",
		"https://www.twitch.tv/somebody/videos/12",
		"https://www.twitch.tv/videos/all",
	])("plays nothing of %s", (address) => {
		expect(at(address)).toMatchObject({ kind: undefined, player: undefined });
	});
});

describe("music", () => {
	it.each<[string, Player]>([
		// A song is a low card, an album a tall one, and a podcast a wide picture.
		[
			"https://music.apple.com/us/album/a/1?l=en",
			{ src: "https://embed.music.apple.com/us/album/a/1?theme={theme}", height: 450, keeps: true },
		],
		[
			"https://music.apple.com/us/album/a/1?i=2",
			{
				src: "https://embed.music.apple.com/us/album/a/1?i=2&theme={theme}",
				height: 175,
				keeps: true,
			},
		],
		[
			"https://music.apple.com/us/song/a/1",
			{ src: "https://embed.music.apple.com/us/song/a/1?theme={theme}", height: 175, keeps: true },
		],
		[
			"https://podcasts.apple.com/us/podcast/a/id1",
			{
				src: "https://embed.podcasts.apple.com/us/podcast/a/id1?theme={theme}",
				ratio: WIDE,
				keeps: true,
			},
		],
		[
			"https://podcasts.apple.com/us/podcast/a/id1?i=2",
			{
				src: "https://embed.podcasts.apple.com/us/podcast/a/id1?i=2&theme={theme}",
				height: 175,
				keeps: true,
			},
		],
		[
			"https://open.spotify.com/intl-de/track/11dFgh?si=1",
			{ src: "https://open.spotify.com/embed/track/11dFgh", obeys: true },
		],
		[
			"https://open.spotify.com/episode/1a",
			{ src: "https://open.spotify.com/embed/episode/1a", obeys: true },
		],
		[
			"https://soundcloud.com/a-b/c-d/s-secret?si=1",
			{
				src: "https://w.soundcloud.com/player/?url=https%3A%2F%2Fsoundcloud.com%2Fa-b%2Fc-d%2Fs-secret",
				obeys: true,
			},
		],
		[
			"https://w.soundcloud.com/player/?url=https%3A//api.soundcloud.com/tracks/293&visual=true",
			{
				src: "https://w.soundcloud.com/player/?url=https%3A%2F%2Fapi.soundcloud.com%2Ftracks%2F293",
				obeys: true,
			},
		],
		[
			"https://tidal.com/browse/track/12?u",
			{ src: "https://embed.tidal.com/tracks/12", obeys: true },
		],
		["https://tidal.com/album/12", { src: "https://embed.tidal.com/albums/12", obeys: true }],
		[
			"https://tidal.com/playlist/0a-1b-2c",
			{ src: "https://embed.tidal.com/playlists/0a-1b-2c", obeys: true },
		],
		[
			"https://www.mixcloud.com/a-b/c-d%C3%A9/",
			{
				src: "https://player-widget.mixcloud.com/widget/iframe/?feed=%2Fa-b%2Fc-d%25C3%25A9%2F",
				obeys: true,
			},
		],
		[
			"https://www.mixcloud.com/a/b",
			{ src: "https://player-widget.mixcloud.com/widget/iframe/?feed=%2Fa%2Fb%2F", obeys: true },
		],
		[
			"https://music.163.com/song?id=12",
			{ src: "https://music.163.com/song/media/outer/url?id=12.mp3", file: true },
		],
	])("%s", (address, player) => {
		expect(at(address).player).toStrictEqual(player);
	});

	// A link to it is still one to music, and gets a card that leads there.
	it.each([
		"https://open.spotify.com/",
		"https://open.spotify.com/user/1a",
		"https://soundcloud.com/",
		"https://soundcloud.com/somebody",
		"https://soundcloud.com/somebody/",
		"https://w.soundcloud.com/player/",
		"https://w.soundcloud.com/player/a",
		"https://tidal.com/artist/12",
		"https://tidal.com/track/",
		"https://www.mixcloud.com/",
		"https://www.mixcloud.com/somebody/",
		"https://www.mixcloud.com/somebody/uploads/",
		"https://www.mixcloud.com/somebody/favorites/",
		"https://www.mixcloud.com/somebody/listens/",
		"https://www.mixcloud.com/somebody/playlists/",
		"https://www.mixcloud.com/somebody/stream/",
		"https://www.mixcloud.com/somebody/playlists/mine/",
		"https://www.mixcloud.com/live/somebody/show/",
		"https://music.163.com/album?id=12",
		"https://y.qq.com/n/ryqq/songDetail/0039",
		"https://www.deezer.com/track/12",
		"https://www.xiaoyuzhoufm.com/episode/12",
		"https://somebody.bandcamp.com/album/a",
		"https://castbox.fm/episode/12",
	])("is not played here from %s", (address) => {
		expect(at(address)).toMatchObject({ kind: "sound", player: undefined });
	});
});

describe("a tool or a drawing", () => {
	const MODEL = "0123456789abcdefABCDEF0123456789";

	it.each<[string, Player]>([
		// Whose link it was and where they looked are not passed on, but for the part of the drawing.
		[
			"https://www.figma.com/design/abc/Name?node-id=1-2&t=secret",
			{ src: "https://embed.figma.com/design/abc/Name?node-id=1-2&embed-host=share", ratio: 4 / 3 },
		],
		[
			"https://figma.com/file/abc",
			{ src: "https://embed.figma.com/file/abc?embed-host=share", ratio: 4 / 3 },
		],
		[
			"https://figma.com/proto/abc",
			{ src: "https://embed.figma.com/proto/abc?embed-host=share", ratio: 4 / 3 },
		],
		[
			"https://figma.com/board/abc",
			{ src: "https://embed.figma.com/board/abc?embed-host=share", ratio: 4 / 3 },
		],
		[
			"https://figma.com/slides/abc",
			{ src: "https://embed.figma.com/slides/abc?embed-host=share", ratio: 4 / 3 },
		],
		[
			"https://figma.com/deck/abc",
			{ src: "https://embed.figma.com/deck/abc?embed-host=share", ratio: 4 / 3 },
		],
		[
			"https://codepen.io/ada-l/pen/abc",
			{ src: "https://codepen.io/ada-l/embed/abc?default-tab=result", ratio: 1.5 },
		],
		[
			"https://codepen.io/ada/full/abc",
			{ src: "https://codepen.io/ada/embed/abc?default-tab=result", ratio: 1.5 },
		],
		[
			"https://codepen.io/ada/details/abc",
			{ src: "https://codepen.io/ada/embed/abc?default-tab=result", ratio: 1.5 },
		],
		[
			"https://codepen.io/team/ada/pen/abc",
			{ src: "https://codepen.io/team/ada/embed/abc?default-tab=result", ratio: 1.5 },
		],
		["https://codesandbox.io/s/a-b-1c", { src: "https://codesandbox.io/embed/a-b-1c", ratio: 1.5 }],
		[
			"https://codesandbox.io/p/sandbox/a-b-1c",
			{ src: "https://codesandbox.io/embed/a-b-1c", ratio: 1.5 },
		],
		[
			"https://codesandbox.io/p/devbox/a-b-1c",
			{ src: "https://codesandbox.io/embed/a-b-1c", ratio: 1.5 },
		],
		[
			"https://stackblitz.com/edit/a-b?file=c",
			{ src: "https://stackblitz.com/edit/a-b?embed=1", ratio: 1.5 },
		],
		[
			"https://stackblitz.com/github/a/b",
			{ src: "https://stackblitz.com/github/a/b?embed=1", ratio: 1.5 },
		],
		[
			`https://sketchfab.com/3d-models/old-key-${MODEL}`,
			{ src: `https://sketchfab.com/models/${MODEL}/embed`, ratio: WIDE, starts: "autostart=1" },
		],
		[
			`https://sketchfab.com/3d-models/${MODEL}`,
			{ src: `https://sketchfab.com/models/${MODEL}/embed`, ratio: WIDE, starts: "autostart=1" },
		],
		[
			`https://sketchfab.com/models/${MODEL}`,
			{ src: `https://sketchfab.com/models/${MODEL}/embed`, ratio: WIDE, starts: "autostart=1" },
		],
		[
			"https://www.desmos.com/calculator/pxdn",
			{ src: "https://www.desmos.com/calculator/pxdn?embed", ratio: 1.5, turns: true },
		],
		[
			"https://www.desmos.com/geometry/pxdn",
			{ src: "https://www.desmos.com/geometry/pxdn?embed", ratio: 1.5, turns: true },
		],
		[
			"https://www.desmos.com/3d/pxdn",
			{ src: "https://www.desmos.com/3d/pxdn?embed", ratio: 1.5, turns: true },
		],
	])("%s", (address, player) => {
		expect(at(address).player).toStrictEqual(player);
	});

	it.each([
		"https://www.figma.com/pricing",
		"https://www.figma.com/a/design/abc",
		"https://www.figma.com/designers",
		"https://codepen.io/ada",
		"https://codepen.io/ada/posts/abc",
		"https://codepen.io/a/b/pen/abc",
		"https://codesandbox.io/dashboard",
		"https://codesandbox.io/p/github/abc",
		"https://codesandbox.io/docs/s/abc",
		"https://stackblitz.com/",
		"https://stackblitz.com/editor",
		"https://stackblitz.com/a/edit/b",
		"https://sketchfab.com/somebody",
		"https://sketchfab.com/3d-models/popular",
		"https://sketchfab.com/models/0123456789",
		"https://www.desmos.com/calculator",
		"https://www.desmos.com/a/calculator/pxdn",
		"https://www.desmos.com/scientific/pxdn",
	])("is not at %s, which is a page like any other", (address) => {
		expect(at(address)).toMatchObject({ kind: undefined, player: undefined });
	});
});

describe("a map", () => {
	it.each<[string, Player]>([
		["https://www.google.com/maps?q=West+Lake", map("q=West+Lake&output=embed")],
		["https://www.google.com/maps/place/West+Lake", map("q=West+Lake&output=embed")],
		["https://www.google.com/maps/search/tea/", map("q=tea&output=embed")],
		// As near as it was looked at, or near enough to see the streets.
		[
			"https://www.google.com/maps/place/A/@30.24,-120.13,9.5z",
			map("q=A&output=embed&ll=30.24%2C-120.13&z=9.5"),
		],
		[
			"https://www.google.com/maps/place/A/@-30.24,120.13,900m",
			map("q=A&output=embed&ll=-30.24%2C120.13&z=14"),
		],
		[
			"https://www.google.com/maps/place/A/@30.24,120.13",
			map("q=A&output=embed&ll=30.24%2C120.13&z=14"),
		],
		// Nothing but a point is that point.
		[
			"https://www.google.com/maps/@30.24,120.13,12z",
			map("q=30.24%2C120.13&output=embed&ll=30.24%2C120.13&z=12"),
		],
	])("%s", (address, player) => {
		expect(at(address).player).toStrictEqual(player);
	});

	it.each([
		"https://www.google.com/maps",
		"https://www.google.com/maps/dir/",
		"https://maps.google.com/",
	])("is not at %s, which names no place", (address) => {
		expect(at(address)).toMatchObject({ kind: undefined, player: undefined });
	});

	it.each([
		["/maps/place/West+Lake+Park/@30.24,120.13,14z", "West Lake Park"],
		["/maps/place/%E8%A5%BF%E6%B9%96/data=1", "西湖"],
		["/maps/search/tea+house", "tea house"],
		["/maps/dir/a/b", undefined],
		["/maps/@30.24,120.13,14z", undefined],
	])("is called after its place: %s", (path, place) => {
		expect(placeOf(new URL(path, "https://www.google.com"))).toBe(place);
	});
});

describe("a post", () => {
	it.each<[string, Player]>([
		["https://x.com/jack/status/20?s=1", tweet("20")],
		["https://twitter.com/jack/statuses/1234", tweet("1234")],
		["https://x.com/i/web/status/20/photo/1", tweet("20")],
		["https://bsky.app/profile/a.test/post/3l6o", post("", { here: true })],
		["https://social.example/@ada/12", post("", { here: true })],
		["https://social.example/@ada.l@other-one.example/12", post("", { here: true })],
		[
			"https://www.threads.com/@a.b/post/Cu-X",
			post("https://www.threads.com/@a.b/post/Cu-X/embed", { light: true }),
		],
		[
			"https://www.instagram.com/p/Cu-X/",
			post("https://www.instagram.com/p/Cu-X/embed/captioned/", { light: true }),
		],
		[
			"https://www.instagram.com/ada/reel/Cu-X/",
			post("https://www.instagram.com/reel/Cu-X/embed/captioned/", { light: true }),
		],
		[
			"https://www.instagram.com/tv/Cu-X/",
			post("https://www.instagram.com/tv/Cu-X/embed/captioned/", { light: true }),
		],
		["https://t.me/telegram/83", telegram("telegram/83")],
		["https://t.me/s/telegram/83", telegram("telegram/83")],
		["https://t.me/durov/8", telegram("durov/8")],
		["https://www.reddit.com/r/ask/comments/z1c9z", reddit("/r/ask/comments/z1c9z")],
		[
			"https://www.reddit.com/r/ask/comments/z1c9z/why_not/",
			reddit("/r/ask/comments/z1c9z/why_not"),
		],
		[
			"https://www.reddit.com/r/ask/comments/z1c9z/why_not/d3f/",
			reddit("/r/ask/comments/z1c9z/why_not/d3f"),
		],
		["https://www.reddit.com/r/ask/comments/z1c9z//d3f/", reddit("/r/ask/comments/z1c9z//d3f")],
	])("%s", (address, player) => {
		expect(at(address)).toMatchObject({ kind: "post" });
		expect(at(address).player).toStrictEqual(player);
	});

	it.each([
		"https://x.com/jack",
		"https://x.com/jack/status/",
		"https://bsky.app/profile/a.test",
		"https://bsky.app/profile/a.test/post/3l6o/liked-by",
		"https://bsky.app/a/profile/a.test/post/3l6o",
		"https://www.threads.com/@a.b",
		"https://www.threads.com/a.b/post/Cu-X",
		"https://www.threads.com/a/@a.b/post/Cu-X",
		"https://www.instagram.com/ada/",
		"https://t.me/telegram",
		// No name there is as short as that: these are ways to something else.
		"https://t.me/c/83",
		"https://t.me/telegram/83/12",
		"https://t.me/a/telegram/83",
		"https://www.reddit.com/r/ask/",
		"https://www.reddit.com/a/r/ask/comments/z1c9z",
		"https://weibo.com/1/a",
	])("is not shown from %s, though it is that site", (address) => {
		expect(at(address)).toMatchObject({ kind: "post", player: undefined });
	});

	it.each([
		"https://example.com/@ada",
		"https://example.com/@ada/posts",
		"https://example.com/@ada/12/more",
		"https://example.com/a/@ada/12",
		"https://example.com/ada/12",
		// Longer than any number Mastodon gives.
		"https://example.com/@ada/123456789012345678901",
	])("is not at %s, on a host nobody knows", (address) => {
		expect(at(address)).toStrictEqual({});
	});
});

describe("a file", () => {
	it.each(["mp3", "m4a", "aac", "ogg", "oga", "opus", "wav", "flac", "MP3"])(
		"to hear is played by the browser: .%s",
		(ending) => {
			const src = `https://example.com/a.${ending}?b=c`;
			expect(at(src)).toStrictEqual({ kind: "sound", player: { src, file: true } });
		},
	);

	it.each(["mp4", "m4v", "webm", "mov", "MP4"])(
		"to watch is played by the browser: .%s",
		(ending) => {
			const src = `https://example.com/a.${ending}?b=c`;
			expect(at(src)).toStrictEqual({ kind: "video", player: { src, file: true } });
		},
	);

	it.each(["/a.mp3.html", "/a.mp4/about", "/mp3", "/a.mp3x", "/a?file=b.mp3", "/a.txt"])(
		"is not at %s",
		(path) => {
			expect(at(`https://example.com${path}`)).toStrictEqual({});
		},
	);
});

describe("an address as it is pasted", () => {
	it.each([
		["  https://example.com/a  ", "https://example.com/a"],
		["http://example.com/a", "http://example.com/a"],
		["HTTPS://Example.com/A", "https://example.com/A"],
		["example.com/a", "https://example.com/a"],
		["example.com/a?of=https://b.test", "https://example.com/a?of=https://b.test"],
		["https://music.163.com/#/song?id=1", "https://music.163.com/song?id=1"],
		["music.163.com/#/song?id=1", "https://music.163.com/song?id=1"],
		["https://example.com/#/song?id=1", "https://example.com/#/song?id=1"],
	])("%s", (pasted, address) => {
		expect(readUrl(pasted)?.href).toBe(address);
	});

	it.each([
		"",
		"some words",
		"localhost",
		"https://localhost/a",
		"https://",
		"mailto:ada@example.com",
		"ftp://example.com/a",
		"web+https://example.com/a",
		"httpsx://example.com/a",
		"blob:https://example.com/a",
	])("is none on the web: %s", (pasted) => {
		expect(readUrl(pasted)).toBeUndefined();
	});

	it.each([
		["https://www.example.com/a", "example.com"],
		["https://example.com/a", "example.com"],
		["https://www2.example.com/a", "www2.example.com"],
		["https://old.www.example.com/a", "old.www.example.com"],
	])("is shown by its host: %s", (address, host) => {
		expect(hostName(new URL(address))).toBe(host);
	});
});
