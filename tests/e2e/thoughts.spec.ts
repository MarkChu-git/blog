import { expect, test, type Page } from "@playwright/test";

import { open, pretendGraphicsCard } from "./interact-support";

const slider = (page: Page) => page.getByRole("slider");
const lens = (page: Page) => page.locator("[data-focus]");
const canvas = (page: Page) => page.locator(".ring-canvas");

/** The thoughts something of which can be seen, by their place. */
const seen = (page: Page) =>
	page.locator("[data-thought]").evaluateAll((all) =>
		all.flatMap((thought, i) => {
			const pieces = [
				...thought.querySelectorAll("[data-word], li, .prose > :not(ul, ol, :has([data-word]))"),
			];
			return pieces.some((piece) => getComputedStyle(piece).visibility === "visible") ? [i] : [];
		}),
	);

const expectSeen = async (page: Page, places: number[]) => {
	await expect
		.poll(async () => {
			const now = await seen(page);
			return now;
		})
		.toEqual(places);
};

/** Turns the ring to a place, in thoughts; between two of them it stays only while it is loose. */
const turnTo = async (page: Page, place: number) => {
	await page.locator("[data-focus]").evaluate((view, to) => {
		view.scrollIntoView({ block: "center", behavior: "instant" });
		view.style.scrollSnapType = "none";
		const last = Number(getComputedStyle(view).getPropertyValue("--last"));
		const left = (to / last) * (view.scrollWidth - view.clientWidth);
		view.scrollTo({ left, behavior: "instant" });
	}, place);
};

test.beforeEach(async ({ page }) => {
	await open(page, "/");
	await turnTo(page, 0);
});

test("one thought is in focus, and half way to the next there is a bit of both", async ({
	page,
}) => {
	await expectSeen(page, [0]);
	await turnTo(page, 0.5);
	await expectSeen(page, [0, 1]);
	await turnTo(page, 1);
	await expectSeen(page, [1]);
});

test("what is in a thought can be pressed, and the others are not in its way", async ({ page }) => {
	const places = await page
		.locator("[data-thought]")
		.evaluateAll((all) => all.flatMap((t, i) => (t.querySelector("pre") ? [i] : [])));
	const [place = -1] = places;
	await turnTo(page, place);
	await expectSeen(page, [place]);
	const top = await page
		.locator("[data-thought] pre")
		.first()
		.evaluate((pre) => {
			const { left, top: y } = pre.getBoundingClientRect();
			return pre.contains(document.elementFromPoint(left + 20, y + 20));
		});
	expect(top).toBe(true);
	const present = await page
		.locator("[data-thought]")
		.evaluateAll((all) => all.filter((t) => getComputedStyle(t).visibility === "visible").length);
	expect(present).toBe(1);
});

test("the keys turn the ring, and it says what is in focus", async ({ page }) => {
	await slider(page).focus();
	const first = await slider(page).getAttribute("aria-valuetext");
	// What turns it is fetched with the focus: the first key can be too early.
	await expect(async () => {
		await page.keyboard.press("Home");
		await page.keyboard.press("ArrowRight");
		await expect(slider(page)).toHaveAttribute("aria-valuenow", "2", { timeout: 3000 });
	}).toPass();
	await expect(slider(page)).not.toHaveAttribute("aria-valuetext", first ?? "");
	await expectSeen(page, [1]);

	const max = Number(await slider(page).getAttribute("aria-valuemax"));
	await page.keyboard.press("End");
	await expect(slider(page)).toHaveAttribute("aria-valuenow", String(max));
	await expectSeen(page, [max - 1]);

	await page.keyboard.press("Home");
	await expect(slider(page)).toHaveAttribute("aria-valuetext", first ?? "");
	await expectSeen(page, [0]);
});

test("a mouse takes hold of the ring, and it comes to rest on a thought", async ({ page }) => {
	const box = await page.locator("[data-focus]").boundingBox();
	const x = box!.x + box!.width / 2;
	const y = box!.y + box!.height - 16;
	await page.mouse.move(x, y);
	await expect(page.locator("[data-ring]")).toHaveCSS("cursor", "grab");
	// The same here: the first pull can be too early.
	await expect(async () => {
		await page.mouse.move(x, y);
		await page.mouse.down();
		await page.mouse.move(x - 60, y, { steps: 5 });
		await page.mouse.move(x - 120, y, { steps: 5 });
		await page.mouse.up();
		await expect(slider(page)).not.toHaveAttribute("aria-valuenow", "1", { timeout: 2000 });
	}).toPass();
	// Thrown, it runs on past others: where it is counts once it is at rest.
	await expect(page.locator("[data-focus]")).not.toHaveAttribute("data-loose");
	const place = Number(await slider(page).getAttribute("aria-valuenow"));
	await expectSeen(page, [place - 1]);
});

/** The ring where it is held, once the script that turns it is there and it is at rest at a place. */
const ringAt = async (page: Page, place: number) => {
	await lens(page).evaluate((view) => {
		view.style.scrollSnapType = "";
	});
	await slider(page).focus();
	await expect(async () => {
		await page.keyboard.press("End");
		await expect(slider(page)).not.toHaveAttribute("aria-valuenow", "1", { timeout: 2000 });
	}).toPass();
	await expectPlace(page, Number(await slider(page).getAttribute("aria-valuemax")) - 1);
	await page.keyboard.press("Home");
	await expectPlace(page, 0);
	for (let i = 1; i <= place; i++) {
		await page.keyboard.press("ArrowRight");
		await expectPlace(page, i);
	}
	const box = await lens(page).boundingBox();
	return { x: box!.x + box!.width / 2, y: box!.y + box!.height - 16 };
};

/** Where the ring has stopped, in thoughts: a fraction is between two of them. */
const expectPlace = async (page: Page, place: number) => {
	await expect
		.poll(async () => {
			const at = await lens(page).evaluate((view) => {
				const last = Number(getComputedStyle(view).getPropertyValue("--last"));
				return (view.scrollLeft / (view.scrollWidth - view.clientWidth)) * last;
			});
			return Number(at.toFixed(2));
		})
		.toBe(place);
};

test("wherever it is sent, the ring comes to rest right on the date", async ({ page }) => {
	await ringAt(page, 1);
	const last = Number(await slider(page).getAttribute("aria-valuemax")) - 1;
	await page.keyboard.press("End");
	await expectPlace(page, last);
	await page
		.locator("[data-stop-at] time")
		.nth(last - 2)
		.click();
	await expectPlace(page, last - 2);
	await expectSeen(page, [last - 2]);
});

// The next three were found by tests/model/lens.tear.ts.
test("a ring that is stopped with a press while it runs still comes to rest on a thought", async ({
	page,
}) => {
	const { x, y } = await ringAt(page, 0);
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x - 40, y, { steps: 3 });
	await page.mouse.move(x - 190, y, { steps: 4 });
	await page.mouse.up();
	await page.waitForTimeout(60);
	await page.mouse.down();
	await page.mouse.up();
	await page.waitForTimeout(1500);
	await expect(lens(page)).not.toHaveAttribute("data-loose");
	await expectPlace(page, Number(await slider(page).getAttribute("aria-valuenow")) - 1);
});

test("a ring let go of beyond its edge does not stick to the mouse", async ({ page }) => {
	const { x } = await ringAt(page, 1);
	const box = await page.locator("[data-ring]").boundingBox();
	const edge = box!.y + box!.height;
	await page.mouse.move(x, edge - 1);
	await page.mouse.down();
	await page.mouse.move(x, edge + 3);
	await page.mouse.up();
	await page.mouse.move(x, edge - 10);
	await page.mouse.move(x - 150, edge - 10, { steps: 5 });
	await expect(page.locator("[data-ring]")).not.toHaveAttribute("data-held");
	await expectPlace(page, 1);
});

test("a key pressed right after the opposite one takes it back", async ({ page }) => {
	await ringAt(page, 1);
	await page.keyboard.press("ArrowRight");
	await page.keyboard.press("ArrowLeft");
	await page.waitForTimeout(1000);
	await expectPlace(page, 1);
});

test("without motion the next thought takes the place of the last at once", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await turnTo(page, 0.4);
	await expectSeen(page, [0]);
	await turnTo(page, 0.6);
	await expectSeen(page, [1]);
});

test("on their own page, what is in the middle of the screen is sharp", async ({ page }) => {
	await open(page, "/notes");
	const note = page.locator("[data-note]").nth(3).locator(".prose > *").first();
	const blur = async (block: ScrollLogicalPosition) => {
		await note.evaluate((el, to) => {
			el.scrollIntoView({ block: to, behavior: "instant" });
		}, block);
		// The timeline is read with the frame after the scroll.
		await page.waitForTimeout(100);
		const filter = await note.evaluate((el) => getComputedStyle(el).filter);
		return filter;
	};
	expect(await blur("center")).toMatch(/^(none|blur\(0px\))$/u);
	expect(await blur("end")).toMatch(/^blur\([1-9]/u);
});

test.describe("the ring as a piece of metal", () => {
	test("is what it was where there is no graphics card", async ({ page }) => {
		await lens(page).scrollIntoViewIfNeeded();
		await page.waitForTimeout(1500);
		await expect(canvas(page)).toHaveCount(0);
		await expect(page.locator("[data-marks]")).toHaveCSS("opacity", "1");
	});

	test("lies exactly over the page's own, turns with it and can still be pressed", async ({
		page,
	}) => {
		const said: string[] = [];
		page.on("console", (m) => {
			// Reading the picture back for the comparison stalls; that is the test's own doing.
			if (!m.text().includes("ReadPixels")) {
				said.push(m.text());
			}
		});
		page.on("pageerror", (e) => said.push(e.message));
		await page.addInitScript(pretendGraphicsCard);
		// The wall is drawn once then, and leaves the processor to the ring.
		await page.emulateMedia({ reducedMotion: "reduce" });
		const heightOf = () => lens(page).evaluate((view) => view.clientHeight);
		const plain = await heightOf();
		await open(page, "/");
		await turnTo(page, 0);
		await expect(lens(page)).toHaveAttribute("data-live");
		expect(await heightOf()).toBe(plain);
		expect(await canvas(page).boundingBox()).toEqual(
			await page.locator("[data-barrel]").boundingBox(),
		);
		await expect(page.locator("[data-marks]")).toHaveCSS("opacity", "0");

		const picture = async () => {
			const shot = await canvas(page).screenshot({ animations: "disabled" });
			return shot.toString("base64");
		};
		const before = await picture();
		await page.locator("[data-stop-at]").nth(1).click();
		await expect(slider(page)).toHaveAttribute("aria-valuenow", "2");
		await expect.poll(picture).not.toBe(before);
		expect(said).toEqual([]);
	});

	test("gives the page its own back when the graphics card is gone", async ({ page }) => {
		await page.addInitScript(pretendGraphicsCard);
		await page.emulateMedia({ reducedMotion: "reduce" });
		await open(page, "/");
		await turnTo(page, 0);
		await expect(lens(page)).toHaveAttribute("data-live");
		await canvas(page).evaluate((el: HTMLCanvasElement) => {
			el.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
		});
		await expect(canvas(page)).toHaveCount(0);
		await expect(page.locator("[data-marks]")).toHaveCSS("opacity", "1");
	});
});

test("a thought by itself has no ring to say that it is seen, and shows its player", async ({
	page,
}) => {
	const shown = await page.evaluate(() =>
		["[data-stage]", "main"].map((place) => {
			const thought = document.createElement("div");
			thought.dataset.thought = "";
			const player = document.createElement("figure");
			player.className = "embed-own";
			const frame = document.createElement("iframe");
			player.appendChild(frame);
			thought.appendChild(player);
			document.querySelector(place)?.appendChild(thought);
			return getComputedStyle(frame).display !== "none";
		}),
	);
	expect(shown).toEqual([false, true]);
});
