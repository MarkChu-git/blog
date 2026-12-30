import { expect, test, type Page, type Route } from "@playwright/test";

import { PATH } from "../support/picks";

const isElsewhere = (url: string) =>
	!url.startsWith("data:") && new URL(url).hostname !== "localhost";

/** What another site answers with is not what is tested, only when it is asked. */
async function answer(page: Page, body: string) {
	const asked: string[] = [];
	await page.route(
		(url) => isElsewhere(url.href),
		async (route) => {
			asked.push(new URL(route.request().url()).hostname);
			await route.fulfill({ contentType: "text/html", body });
		},
	);
	return asked;
}

test.describe("links to other sites", () => {
	test("a song in a thought is the card its own site has for it, once it is near", async ({
		page,
	}) => {
		const asked = await answer(page, "<p>player</p>");
		// Low enough that the song is not near from the start.
		await page.setViewportSize({ width: 1280, height: 500 });
		await page.goto("/zh/notes");
		await page.waitForLoadState("networkidle");
		const place = page.locator(".embed-own", { hasText: "Clair de Lune" });
		const card = place.locator(".embed-wait");
		const song = place.locator("iframe");
		await expect(card).toBeVisible();
		await expect(song).toHaveCount(0);
		expect(asked).toEqual([]);
		await card.scrollIntoViewIfNeeded();
		await expect(song).toHaveAttribute("src", /^https:\/\/embed\.music\.apple\.com\//u);
		await expect(song.contentFrame().getByText("player")).toBeVisible();
		await expect(card).toBeHidden();
	});

	test("the home page asks nobody for it until the ring is turned there", async ({ page }) => {
		const asked = await answer(page, "<p>player</p>");
		await page.goto("/");
		const ring = page.locator("[data-focus]");
		await ring.scrollIntoViewIfNeeded();
		await page.waitForLoadState("networkidle");
		expect(asked).toEqual([]);
		const { index, last } = await ring.evaluate((view) => {
			const all = [...view.querySelectorAll("[data-thought]")];
			return {
				index: all.findIndex((one) => one.querySelector(".embed-own")),
				last: all.length - 1,
			};
		});
		await ring.evaluate((view, at) => {
			view.scrollTo({ left: (view.scrollWidth - view.clientWidth) * at });
		}, index / last);
		await expect(ring.locator("iframe").contentFrame().getByText("player")).toBeVisible();
	});

	test("a film asks another site only when it is played, with a key too", async ({ page }) => {
		const asked = await answer(page, "<p>player</p>");
		await page.goto(PATH.blocks);
		const film = page.locator(".embed-stage", { hasText: "Big Buck Bunny" });
		await film.scrollIntoViewIfNeeded();
		await expect(film.locator("img")).toBeVisible();
		expect(asked.filter((host) => host.includes("youtube"))).toEqual([]);
		await film.locator("summary").focus();
		await page.keyboard.press("Enter");
		await expect(film.locator("iframe").contentFrame().getByText("player")).toBeVisible();
	});

	test("the picture of a film fills its stage, whatever its shape is", async ({ page }) => {
		// A square one, on a stage that is wide.
		await page.route("**/_image?*ytimg*", (route) =>
			route.fulfill({
				contentType: "image/svg+xml",
				body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"/>',
			}),
		);
		await page.goto(PATH.blocks);
		const film = page.locator(".embed-stage", { hasText: "Big Buck Bunny" });
		await film.scrollIntoViewIfNeeded();
		await expect(film.locator("img")).toBeVisible();
		const [stage, picture] = await Promise.all([
			film.locator("summary").boundingBox(),
			film.locator("img").boundingBox(),
		]);
		expect(picture).toEqual(stage);
	});

	test("a record on the page gets no box when it is pointed at", async ({ page }) => {
		await page.goto(PATH.blocks);
		const record = page.locator("a.song-record");
		await record.hover();
		await expect(record).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
		await expect(record).toHaveCSS("box-shadow", "none");
	});

	test("a name of a site that is too long ends in dots", async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto(PATH.blocks);
		const name = page.getByText("the-label-with-the-longest-name.bandcamp.com", { exact: true });
		await expect(name).toHaveCSS("text-overflow", "ellipsis");
		expect(await name.evaluate((text) => text.scrollWidth > text.clientWidth)).toBe(true);
	});

	test("a card is in the place of a player that does not come", async ({ page }) => {
		// Neither an answer nor an error, for as long as the test lasts.
		const held: Route[] = [];
		await page.route(
			(url) => isElsewhere(url.href),
			(route) => {
				held.push(route);
			},
		);
		await page.goto("/notes", { waitUntil: "domcontentloaded" });
		const card = page.locator(".embed-wait", { hasText: "Clair de Lune" });
		await card.scrollIntoViewIfNeeded();
		await expect(card).toBeVisible();
		await expect(card).toHaveAttribute("href", /^https:\/\/music\.apple\.com\//u);
	});

	test("a song is fetched when its key is pressed, and played on the card", async ({ page }) => {
		// Twenty seconds of silence, as a file any browser can play.
		const wave = Buffer.alloc(44 + 8000 * 20, 128);
		wave.write("RIFF", 0);
		wave.writeUInt32LE(wave.length - 8, 4);
		wave.write("WAVEfmt ", 8);
		wave.writeUInt32LE(16, 16);
		wave.writeUInt16LE(1, 20);
		wave.writeUInt16LE(1, 22);
		wave.writeUInt32LE(8000, 24);
		wave.writeUInt32LE(8000, 28);
		wave.writeUInt16LE(1, 32);
		wave.writeUInt16LE(8, 34);
		wave.write("data", 36);
		wave.writeUInt32LE(wave.length - 44, 40);
		let asked = 0;
		await page.route("**/song/media/outer/url?*", (route) => {
			asked += 1;
			return route.fulfill({ contentType: "audio/wav", body: wave });
		});
		await page.goto(PATH.blocks);
		const song = page.locator(".song-turntable");
		await expect(song).toContainText("周杰伦 · 叶惠美");
		await expect(song.getByRole("slider")).toBeHidden();
		const height = await song.evaluate((element) => element.clientHeight);
		expect(asked).toBe(0);
		await song.getByRole("button", { name: "Play" }).click();
		await expect(song.getByRole("button", { name: "Pause" })).toBeVisible();
		await expect(song.getByRole("slider")).toBeVisible();
		expect(await song.evaluate((element) => element.clientHeight)).toBe(height);
		// Beside the key on a wide page, and beside the sleeve with the key on it on a phone.
		const isClear = await song.evaluate((element) => {
			const key = element.querySelector("button")?.getBoundingClientRect();
			const bar = element.querySelector("input")?.getBoundingClientRect();
			return !!key && !!bar && (bar.right <= key.left || bar.left >= key.right);
		});
		expect(isClear).toBe(true);
	});

	test("a tape is played by the player of its own site, and nothing of that is seen", async ({
		page,
	}) => {
		// It does what the player of Mixcloud does when it is told to.
		const asked = await answer(
			page,
			`<p>player</p><script>
				const say = (it) => parent.postMessage(JSON.stringify({ mixcloud: "playerWidget", ...it }), "*");
				const tell = (eventName, ...args) => say({ type: "event", data: { eventName, args } });
				let at = 0;
				addEventListener("message", ({ data }) => {
					const { methodName, args } = JSON.parse(data).data;
					if (methodName === "seek") at = args[0];
					else tell(methodName);
					tell("progress", at, 100);
				});
				say({ type: "ready" });
			</script>`,
		);
		await page.goto(PATH.blocks);
		const song = page.locator(".song-tape");
		await song.scrollIntoViewIfNeeded();
		const key = song.getByRole("button", { name: "Play" });
		await expect(key).toBeVisible();
		expect(asked.filter((host) => host.includes("mixcloud"))).toEqual([]);
		const before = await song.boundingBox();
		await key.press("Enter");
		await expect(song.getByRole("button", { name: "Pause" })).toBeVisible();
		await expect(song).toHaveAttribute("data-playing");
		await expect(song).not.toHaveAttribute("data-waits");
		// The card is what it was: as large, with its name, and with the line of this site.
		const line = song.getByRole("slider");
		await expect(line).toBeVisible();
		const after = await song.boundingBox();
		expect(after?.height).toBe(before?.height);
		await expect(song.getByRole("link", { name: "An hour of music" })).toBeVisible();
		await expect(song.locator("div:has(> iframe)")).toHaveCSS("opacity", "0");
		await line.fill("0.5");
		await expect(song.locator("[data-time]")).toHaveText(/^0:5\d$/u);
		await song.getByRole("button", { name: "Pause" }).click();
		await expect(song).not.toHaveAttribute("data-playing");
		expect(new URL(page.url()).pathname).toBe(PATH.blocks);
	});

	test("a song whose site does not answer has a way there", async ({ page }) => {
		await page.clock.install();
		await page.route("https://player-widget.mixcloud.com/**", () => {
			// Neither an answer nor an error.
		});
		await page.goto(PATH.blocks);
		const song = page.locator(".song-tape");
		await song.scrollIntoViewIfNeeded();
		await song.getByRole("button", { name: "Play" }).click();
		await expect(song).toHaveAttribute("data-waits");
		const way = song.getByRole("link", { name: "Listen at Mixcloud" });
		await expect(way).toBeHidden();
		await page.clock.runFor(13_000);
		await expect(way).toBeVisible();
		await expect(way).toHaveAttribute(
			"href",
			"https://www.mixcloud.com/somebody/an-hour-of-music/",
		);
	});

	test("a song that no player here may play leads to its site", async ({ page }) => {
		await page.goto(PATH.blocks);
		await expect(page.locator("a.song-heart")).toHaveAttribute(
			"href",
			"https://www.deezer.com/track/3135556",
		);
	});

	test("a song that is not for everybody says where it can be heard", async ({ page }) => {
		await page.route("**/song/media/outer/url?*", (route) =>
			route.fulfill({ status: 404, contentType: "text/html", body: "gone" }),
		);
		await page.goto(PATH.blocks);
		const song = page.locator(".song-turntable");
		await song.getByRole("button", { name: "Play" }).press("Enter");
		const way = song.getByRole("link", { name: "Only at NetEase" });
		await expect(way).toBeFocused();
		await expect(way).toHaveAttribute("href", "https://music.163.com/song?id=186016");
	});

	test("a post is quoted, and then it is the real one, as tall as it says", async ({ page }) => {
		await page.route("**/embed/post?*", (route) =>
			route.fulfill({
				contentType: "text/html",
				// Like the real one it is of another origin, and measures itself when it is laid out:
				// a browser does not lay it out while it is `visibility: hidden`.
				headers: { "Content-Security-Policy": "sandbox allow-scripts" },
				body: `<body style="margin: 0"><p style="margin: 0; height: 333px">the real one</p><script>
					new ResizeObserver(() => parent.postMessage({ height: document.body.offsetHeight }, "*")).observe(document.body);
				</script>`,
			}),
		);
		await page.goto(PATH.blocks);
		const post = page.locator("[data-post]");
		await post.scrollIntoViewIfNeeded();
		const frame = post.locator("iframe");
		await expect(frame.contentFrame().getByText("the real one")).toBeVisible();
		await expect(frame).toHaveCSS("height", "333px");
		await expect(post.locator("blockquote")).toBeHidden();
	});

	test("a post that is not there stays quoted", async ({ page }) => {
		await page.goto(PATH.blocks);
		const post = page.locator("[data-post]");
		await post.scrollIntoViewIfNeeded();
		await expect(post.locator("iframe")).toHaveAttribute("src", /^\/embed\/post\?.*theme=light$/u);
		await page.waitForLoadState("networkidle");
		await expect(post.locator("blockquote")).toBeVisible();
		// The empty frame over it is in nobody's way.
		await expect(post.locator("iframe")).toHaveAttribute("inert", "");
		await post.getByRole("link").click({ trial: true });
	});

	test("what another site has sent is no part of this one", async ({ page }) => {
		const refused: string[] = [];
		page.on("console", (said) => {
			if (said.text().includes("Content Security Policy")) {
				refused.push(said.text());
			}
		});
		await page.goto(PATH.blocks);
		const written = await page.locator("[data-post]").getAttribute("data-post");
		const response = await page.goto((written ?? "").replace("{theme}", "dark"));
		expect(response?.status()).toBe(200);
		await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
		// An origin of its own, so nothing in it can read or change what is here.
		expect(await page.evaluate(() => globalThis.origin)).toBe("null");
		// The one script of this site may run, and another one may not.
		expect(refused).toStrictEqual([]);
		await page.evaluate(() => {
			const script = document.createElement("script");
			script.textContent = "document.title = 'taken over'";
			document.body.appendChild(script);
		});
		expect(refused).toHaveLength(1);
		await expect(page).not.toHaveTitle("taken over");
	});

	test("a post is shown for this site's own pages only", async ({ request }) => {
		const response = await request.get(
			`/embed/post?url=https%3A%2F%2Fsocial.example%2F%40a%2F1&sign=${"0".repeat(64)}`,
		);
		expect(response.status()).toBe(404);
	});

	test("a film is looked up for this site's own pages only", async ({ request }) => {
		const response = await request.get(
			`/embed/film?url=https%3A%2F%2Ft.me%2Fsomebody%2F1&film=0&sign=${"0".repeat(64)}`,
		);
		expect(response.status()).toBe(404);
	});

	test("a picture is fetched for this site's own cards only", async ({ request }) => {
		const response = await request.get(
			`/og/link.webp?src=https%3A%2F%2Fexample.com%2Fa.jpg&w=800&sign=${"0".repeat(64)}`,
		);
		expect(response.status()).toBe(404);
	});
});
