import { expect, test } from "@playwright/test";
import sharp from "sharp";

import { metaContent } from "./http-util";

const PAGES = [
	["/", "/og/site.jpg"],
	["/posts", "/og/site.jpg"],
	["/zh", "/zh/og/site.jpg"],
	["/posts/designing-with-constraints", "/og/posts/designing-with-constraints.jpg"],
	["/zh/posts/designing-with-constraints", "/zh/og/posts/designing-with-constraints.jpg"],
	["/posts/emdash-from-scratch-part-3", "/og/posts/emdash-from-scratch-part-3.jpg"],
	["/projects/dotfiles", "/og/projects/dotfiles.jpg"],
	["/docs/installation", "/og/docs/installation.jpg"],
	["/pages/about", "/og/pages/about.jpg"],
] as const;

test.describe("share cards", () => {
	for (const [path, card] of PAGES) {
		test(`${path} is shared with its card`, async ({ request }) => {
			const page = await request.get(path);
			const html = await page.text();
			const address = new URL(metaContent(html, "og:image") ?? "");
			expect(address.pathname).toBe(card);
			expect(metaContent(html, "twitter:image")).toBe(address.href);
			expect(metaContent(html, "twitter:card")).toBe("summary_large_image");
			expect(metaContent(html, "og:image:alt")?.length).toBeGreaterThan(1);

			const response = await request.get(address.pathname + address.search);
			expect(response.status()).toBe(200);
			expect(response.headers()["content-type"]).toBe("image/jpeg");
			const body = await response.body();
			// WhatsApp leaves out anything much larger.
			expect(body.byteLength).toBeLessThan(300_000);
			const { width, height } = await sharp(body).metadata();
			expect(String(width)).toBe(metaContent(html, "og:image:width"));
			expect(String(height)).toBe(metaContent(html, "og:image:height"));
		});
	}

	test("is described by the words on it, not by the page it stands for", async ({ request }) => {
		const alt = async (path: string) => {
			const page = await request.get(path);
			return metaContent(await page.text(), "og:image:alt");
		};
		const site = await alt("/");
		expect(await alt("/posts")).toBe(site);
		expect(await alt("/search?q=something")).toBe(site);
		expect(await alt("/posts/designing-with-constraints")).toBe("Designing with Constraints");
	});

	test("is set in the theme's ink: the small print is lighter than the title", async ({
		request,
	}) => {
		const response = await request.get("/og/site.jpg");
		const card = sharp(await response.body());
		const darkest = async (top: number, height: number) => {
			// stats() reads the picture as it came in, so the piece is cut out first.
			const piece = card.clone().extract({ left: 110, top, width: 500, height });
			const { channels } = await sharp(await piece.png().toBuffer()).stats();
			return channels[0].min;
		};
		expect(await darkest(130, 80)).toBeLessThan(40);
		expect(await darkest(245, 50)).toBeGreaterThan(50);
	});

	test("two entries do not share a card, nor two languages", async ({ request }) => {
		const cards = await Promise.all(
			[...new Set(PAGES.map(([, card]) => card))].map(async (card) => {
				const response = await request.get(card);
				const body = await response.body();
				return body.toString("base64");
			}),
		);
		expect(new Set(cards).size).toBe(cards.length);
	});

	test("there is none for what is not there", async ({ request }) => {
		for (const path of ["/og/posts/nope.jpg", "/og/notes/x.jpg", "/og/constructor/x.jpg"]) {
			const response = await request.get(path);
			expect(response.status(), path).toBe(404);
		}
	});
});
