import { expect, test } from "@playwright/test";

/** The seed has a song in a thought: on the page of the thoughts, and in the ring on the home page. */
const isElsewhere = (url: string) =>
	!url.startsWith("data:") && new URL(url).hostname !== "localhost";

test.describe("a song in a thought", () => {
	test.beforeEach(async ({ page }) => {
		// What another site answers with is not what is tested, only when it is asked.
		await page.route(
			(url) => isElsewhere(url.href),
			async (route) => {
				await route.fulfill({ contentType: "text/html", body: "<p>player</p>" });
			},
		);
	});

	test("asks another site only when it is played", async ({ page }) => {
		const asked: string[] = [];
		page.on("request", (request) => {
			if (isElsewhere(request.url())) {
				asked.push(new URL(request.url()).hostname);
			}
		});
		await page.goto("/notes");
		const song = page.locator(".embed", { hasText: "Clair de Lune" });
		await song.scrollIntoViewIfNeeded();
		await page.waitForLoadState("networkidle");
		expect(asked).toEqual([]);
		await song.locator("summary").click();
		await expect(song.frameLocator("iframe").getByText("player")).toBeVisible();
		expect(asked).toEqual(["embed.music.apple.com"]);
	});

	test("opens with the keyboard too, and links to where it is from", async ({ page }) => {
		await page.goto("/zh/notes");
		const song = page.locator(".embed", { hasText: "Clair de Lune" });
		await expect(song.getByRole("link", { name: "Apple Music" })).toHaveAttribute(
			"href",
			/^https:\/\/music\.apple\.com\//u,
		);
		await song.locator("summary").focus();
		await page.keyboard.press("Enter");
		await expect(song.locator("iframe")).toBeVisible();
	});
});
