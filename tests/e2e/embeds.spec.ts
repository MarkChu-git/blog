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
	test("a song in a thought is the card its own site has for it", async ({ page }) => {
		await answer(page, "<p>player</p>");
		await page.goto("/zh/notes");
		const song = page.locator('.embed-own iframe[title^="Clair de Lune"]');
		await song.scrollIntoViewIfNeeded();
		await expect(song).toHaveAttribute("src", /^https:\/\/embed\.music\.apple\.com\//u);
		await expect(song.contentFrame().getByText("player")).toBeVisible();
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
			return { index: all.findIndex((one) => one.querySelector("iframe")), last: all.length - 1 };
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
		// The lowest player there is (NetEase): what it is called is still whole.
		const inside = await card.evaluate((element) => {
			element.style.blockSize = "66px";
			const title = element.querySelector(".embed-title")?.getBoundingClientRect();
			return !!title && title.bottom <= element.getBoundingClientRect().bottom - 4;
		});
		expect(inside).toBe(true);
	});

	test("a post is quoted, and then it is the real one, as tall as it says", async ({ page }) => {
		await page.route("**/embed/post?*", (route) =>
			route.fulfill({
				contentType: "text/html",
				body: `<p>the real one</p><script>parent.postMessage({ height: 333 }, "*")</script>`,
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

	test("a picture is fetched for this site's own cards only", async ({ request }) => {
		const response = await request.get(
			`/og/link.webp?src=https%3A%2F%2Fexample.com%2Fa.jpg&w=800&sign=${"0".repeat(64)}`,
		);
		expect(response.status()).toBe(404);
	});
});
