import { expect, test, type Browser, type Page } from "@playwright/test";

import { SLUG } from "../support/picks";
import { ARTICLE, watchErrors } from "./helpers";
import { open, POSTS, pretendGraphicsCard } from "./interact-support";

async function withMotion(browser: Browser, baseURL: string | undefined, reduce: boolean) {
	const context = await browser.newContext({
		baseURL,
		viewport: { width: 1440, height: 900 },
		reducedMotion: reduce ? "reduce" : "no-preference",
	});
	return { context, page: await context.newPage() };
}

test.describe("prefers-reduced-motion", () => {
	test("smooth scrolling follows the preference: on when motion is allowed, off when reduced", async ({
		browser,
		baseURL,
	}) => {
		for (const reduce of [false, true]) {
			const { context, page } = await withMotion(browser, baseURL, reduce);
			await open(page, "/");
			const behavior = await page.evaluate(
				() => getComputedStyle(document.documentElement).scrollBehavior,
			);
			expect(behavior, `reduce=${reduce}`).toBe(reduce ? "auto" : "smooth");
			await context.close();
		}
	});

	test("the load-in animation runs normally and is switched off with reduced motion", async ({
		browser,
		baseURL,
	}) => {
		for (const reduce of [false, true]) {
			const { context, page } = await withMotion(browser, baseURL, reduce);
			await page.goto("/");
			const names = await page
				.locator("[data-enter]")
				.evaluateAll((els) => els.map((el) => getComputedStyle(el).animationName));
			expect(names.length).toBeGreaterThan(1);
			for (const name of names) {
				expect(name, `reduce=${reduce}`).toBe(reduce ? "none" : "enter");
			}
			await context.close();
		}
	});

	test("the glide highlight only slides when motion is allowed; with reduced motion it just fades", async ({
		browser,
		baseURL,
	}) => {
		const transitionProps: Record<string, string> = {};
		for (const reduce of [false, true]) {
			const { context, page } = await withMotion(browser, baseURL, reduce);
			await open(page, "/");
			transitionProps[String(reduce)] = await page
				.locator(".glide-pill")
				.first()
				.evaluate((el) => getComputedStyle(el).transitionProperty);
			await context.close();
		}
		expect(transitionProps.false).toContain("transform");
		expect(transitionProps.true).not.toContain("transform");
		expect(transitionProps.true).toContain("opacity");
	});

	test("the cat can be thrown and comes back to its place, except with reduced motion", async ({
		browser,
		baseURL,
	}) => {
		for (const reduce of [false, true]) {
			const { context, page } = await withMotion(browser, baseURL, reduce);
			await open(page, "/");
			const cat = page.locator("[data-cat-toy]");
			// The load-in moves it; wait until it stands still. (Scroll-driven animations never finish.)
			await page.evaluate(() =>
				Promise.all(
					document
						.getAnimations()
						.filter((a) => a.timeline === document.timeline)
						.map((a) => a.finished),
				),
			);
			const home = await cat.boundingBox();
			const x = (home?.x ?? 0) + (home?.width ?? 0) / 2;
			const y = (home?.y ?? 0) + (home?.height ?? 0) / 2;
			await page.mouse.move(x, y);
			await page.mouse.down();
			await page.mouse.move(x + 120, y + 60, { steps: 6 });
			const held = await cat.evaluate((el) => (el as HTMLElement).style.transform);
			await page.mouse.up();
			expect(held === "", `reduce=${reduce}`).toBe(reduce);
			await expect.poll(() => cat.boundingBox()).toEqual(home);
			await context.close();
		}
	});
});

test.describe("the wall on the home page", () => {
	test("a key gives way under the pointer", async ({ page }) => {
		await open(page, "/");
		const face = page.locator(".wall-face");
		await face.scrollIntoViewIfNeeded();
		const box = await face.boundingBox();
		const [x, y] = [(box?.x ?? 0) + 60, (box?.y ?? 0) + 30];
		await page.mouse.move(x, y);
		await expect
			.poll(() =>
				page.evaluate(
					([px, py]) => {
						const key = document.elementFromPoint(px, py)?.closest(".key");
						return key ? Number(getComputedStyle(key).scale) : 1;
					},
					[x, y],
				),
			)
			.toBeLessThan(1);
	});

	test("stays CSS where drawing has no graphics card", async ({ page }) => {
		await open(page, "/");
		await page.waitForTimeout(2000);
		await expect(page.locator(".wall-face .key").first()).toBeVisible();
		await expect(page.locator(".wall-canvas")).toHaveCount(0);
	});

	test("is a lit scene where there is one, in both themes, without a word from the driver", async ({
		page,
	}) => {
		const said: string[] = [];
		page.on("console", (m) => {
			// Reading the picture back for the comparison below stalls; that is the test's own doing.
			if (!m.text().includes("ReadPixels")) {
				said.push(m.text());
			}
		});
		page.on("pageerror", (e) => said.push(e.message));
		// With reduced motion the scene is one still frame, which software can manage.
		await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "light" });
		await page.addInitScript(pretendGraphicsCard);
		await open(page, "/");
		const canvas = page.locator(".wall-canvas");
		await expect(page.locator(".wall-face[data-live]")).toBeAttached();
		const brightness = async () => {
			const shot = await canvas.screenshot({ animations: "disabled" });
			return page.evaluate(
				async (data) => {
					const response = await fetch(data);
					const image = await createImageBitmap(await response.blob());
					const pad = new OffscreenCanvas(image.width, image.height).getContext("2d");
					pad?.drawImage(image, 0, 0);
					const px = pad?.getImageData(0, 0, image.width, image.height).data ?? [];
					let sum = 0;
					for (let i = 0; i < px.length; i += 4) {
						sum += px[i];
					}
					return sum / (px.length / 4);
				},
				`data:image/png;base64,${shot.toString("base64")}`,
			);
		};
		expect(await brightness()).toBeGreaterThan(150);
		await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
		await expect.poll(brightness).toBeLessThan(80);
		expect(said).toEqual([]);
	});

	test("a resting finger takes the light and the page stays put, a flick scrolls it", async ({
		browser,
		baseURL,
	}) => {
		const context = await browser.newContext({
			baseURL,
			viewport: { width: 390, height: 844 },
			hasTouch: true,
			isMobile: true,
		});
		const page = await context.newPage();
		await page.addInitScript(pretendGraphicsCard);
		await open(page, "/");
		const face = page.locator(".wall-face[data-live]");
		await expect(face).toBeAttached();
		await face.evaluate((el) => {
			el.scrollIntoView({ block: "center", behavior: "instant" });
		});
		const cdp = await context.newCDPSession(page);
		/** Puts a finger on the keys, waits, and pulls it up by 160px; says how far the page went. */
		const pull = async (rest: number) => {
			const box = await face.boundingBox();
			const x = box!.x + 40;
			const y = box!.y + box!.height - 30;
			const before = await page.evaluate(() => scrollY);
			// With the time of each written on it: how busy this machine is must not count.
			const now = Date.now() / 1000;
			const touch = (type: "touchStart" | "touchMove" | "touchEnd", up: number, after: number) =>
				cdp.send("Input.dispatchTouchEvent", {
					type,
					touchPoints: type === "touchEnd" ? [] : [{ x, y: y - up }],
					timestamp: now + after / 1000,
				});
			await touch("touchStart", 0, 0);
			for (let i = 1; i <= 8; i++) {
				await touch("touchMove", i * 20, rest + i * 8);
			}
			await touch("touchEnd", 160, rest + 400);
			await page.waitForTimeout(300);
			const after = await page.evaluate(() => scrollY);
			return after - before;
		};
		expect(await pull(300)).toBe(0);
		expect(await pull(0)).toBeGreaterThan(80);
		await context.close();
	});
});

test.describe("glide highlight on the home page", () => {
	test("one pill follows the pointer from row to row and hides when it leaves", async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await open(page, "/");
		const rows = page.locator("[data-glide] [data-glide-item]");
		const count = await rows.count();
		expect(count).toBeGreaterThanOrEqual(3);
		const pill = page.locator("[data-glide] .glide-pill");
		await expect(pill).toHaveCount(1);
		await expect(pill).toHaveCSS("opacity", "0");

		const seen: number[] = [];
		for (const i of [0, 2, count - 1]) {
			const row = rows.nth(i);
			await row.scrollIntoViewIfNeeded();
			// Let scroll-reveal and layout shifts finish so the pill measures the settled row.
			let last = -1;
			await expect
				.poll(async () => {
					const current = await row.boundingBox();
					const y = current?.y ?? -2;
					const steady = y === last;
					last = y;
					return steady;
				})
				.toBe(true);
			const box = await row.boundingBox();
			await page.mouse.move((box?.x ?? 0) + 40, (box?.y ?? 0) + (box?.height ?? 0) / 2);
			await page.mouse.move((box?.x ?? 0) + 44, (box?.y ?? 0) + (box?.height ?? 0) / 2);
			await expect(pill).toHaveCSS("opacity", "1");
			// Settled when the pill's top edge sits on the row's top edge.
			await expect
				.poll(async () => {
					const p = await pill.boundingBox();
					const r = await row.boundingBox();
					return Math.abs((p?.y ?? 0) - (r?.y ?? 0));
				})
				.toBeLessThan(2);
			const p = await pill.boundingBox();
			const r = await row.boundingBox();
			expect(Math.abs((p?.height ?? 0) - (r?.height ?? 0))).toBeLessThan(2);
			// Place on the page, not in the window: the page scrolls between rows.
			seen.push(Math.round((p?.y ?? 0) + (await page.evaluate(() => window.scrollY))));
		}
		expect(new Set(seen).size, "the pill moved to a different place each time").toBe(3);

		await page.mouse.move(2, 2);
		await expect(pill).toHaveCSS("opacity", "0");
		expect(errors).toEqual([]);
	});

	test("keyboard focus drives the pill too, and losing focus hides it", async ({ page }) => {
		await open(page, "/");
		const pill = page.locator("[data-glide] .glide-pill");
		const link = page.locator("[data-glide] [data-glide-item] a").nth(1);
		await link.scrollIntoViewIfNeeded();
		// Any key press puts the page in keyboard modality, so the focus below is :focus-visible.
		await page.keyboard.press("Tab");
		await link.focus();
		await expect(link).toBeFocused();
		await expect(pill).toHaveCSS("opacity", "1");
		await link.evaluate((el) => {
			(el as HTMLElement).blur();
		});
		await expect(pill).toHaveCSS("opacity", "0");
	});
});

test.describe("previews beside a list", () => {
	test("the excerpt of a row shows when the row is pointed at or focused", async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await open(page, "/posts");
		const rows = page.locator("[data-glide-item]");
		const previews = page.locator("[data-preview]");
		await expect(previews.nth(0)).toBeVisible();
		await expect(previews.nth(2)).toBeHidden();
		await rows.nth(2).hover();
		await expect(previews.nth(2)).toBeVisible();
		await expect(previews.nth(0)).toBeHidden();
		await page.mouse.move(2, 2);
		await expect(previews.nth(2)).toBeVisible();
		await rows.nth(3).getByRole("link").focus();
		await page.keyboard.press("Tab");
		await expect(previews.nth(4)).toBeVisible();
	});

	test("a phone shows titles and dates only", async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await open(page, "/posts");
		await expect(page.locator("[data-preview]").first()).toBeHidden();
		await expect(page.locator("[data-glide-item] time").first()).toBeVisible();
	});
});

const width = (page: Page) =>
	page.locator("[data-tray]").evaluate((el) => el.getBoundingClientRect().width);
const scrollBy = (page: Page, top: number) =>
	page.evaluate((y) => {
		window.scrollBy({ top: y, behavior: "instant" });
	}, top);

test.describe("the masthead while reading", () => {
	test("drawn in where no key is current, the cat stands in the middle of the tray", async ({
		page,
	}) => {
		await open(page, "/");
		await page.mouse.move(5, 400);
		await page.mouse.wheel(0, 700);
		// Whatever is folded away must take its gaps with it.
		await expect
			.poll(() =>
				page.locator("[data-tray]").evaluate((tray) => {
					const box = tray.getBoundingClientRect();
					const cat = tray.querySelector("a")?.getBoundingClientRect();
					const [left, right] = cat ? [cat.left - box.left, box.right - cat.right] : [0, 99];
					return box.width < 80 && Math.abs(left - right) < 1;
				}),
			)
			.toBe(true);
	});

	test("draws in on the way down, opens on the way up and for the keyboard", async ({ page }) => {
		await open(page, ARTICLE);
		const tray = page.locator("[data-tray]");
		const full = await width(page);
		await scrollBy(page, 900);
		await expect.poll(() => width(page)).toBeLessThan(full / 2);
		await expect(tray.getByRole("link", { name: "Writing" })).toBeInViewport({ ratio: 0.9 });
		await scrollBy(page, -120);
		await expect.poll(() => width(page)).toBe(full);
		await scrollBy(page, 300);
		await expect.poll(() => width(page)).toBeLessThan(full / 2);
		await tray.getByRole("link", { name: "Writing" }).focus();
		await page.keyboard.press("Tab");
		await expect(tray.getByRole("link", { name: "Notes" })).toBeFocused();
		await expect.poll(() => width(page)).toBe(full);
		await expect(tray).toBeInViewport({ ratio: 1 });
	});

	test("opens under the pointer", async ({ page }) => {
		await open(page, ARTICLE);
		const full = await width(page);
		await scrollBy(page, 900);
		await expect.poll(() => width(page)).toBeLessThan(full / 2);
		// Not hover(): that scrolls the page to the tray first, which opens it by itself.
		const box = await page.locator("[data-tray]").boundingBox();
		await page.mouse.move((box?.x ?? 0) + 20, (box?.y ?? 0) + 20);
		await expect.poll(() => width(page)).toBe(full);
		await page.mouse.move(2, 400);
		await expect.poll(() => width(page)).toBeLessThan(full / 2);
	});

	test("slides without laying the page out again, and only with what the compositor can do alone", async ({
		page,
	}) => {
		await open(page, "/docs/installation");
		await page.mouse.move(5, 500);
		const full = await width(page);
		// Long enough for whatever the page still does after loading.
		await page.waitForTimeout(1000);
		const cdp = await page.context().newCDPSession(page);
		await cdp.send("Performance.enable");
		const layouts = async () => {
			const { metrics } = await cdp.send("Performance.getMetrics");
			return metrics.find(({ name }) => name === "LayoutCount")?.value ?? 0;
		};
		const inMotion = () =>
			page
				.locator("[data-tray]")
				.evaluate((tray) => [
					...new Set(
						tray
							.getAnimations({ subtree: true })
							.map((a) => (a as CSSTransition).transitionProperty),
					),
				]);
		for (const by of [300, -100]) {
			const before = await layouts();
			await scrollBy(page, by);
			await expect.poll(inMotion).toContain("translate");
			const moving = await inMotion();
			expect(moving.filter((p) => !/^(?:translate|scale|opacity)$/u.test(p))).toEqual([]);
			await (by > 0
				? expect.poll(() => width(page)).toBeLessThan(full / 2)
				: expect.poll(inMotion).toEqual([]));
			// Before, there was one for each of the 25 frames.
			expect((await layouts()) - before, `scrolled by ${by}`).toBeLessThan(12);
		}
	});

	test("sets off slowly, or the first frame looks as if it stuck", async ({ page }) => {
		await open(page, ARTICLE);
		await page.mouse.move(5, 500);
		await page.waitForTimeout(500);
		await scrollBy(page, 900);
		const part = await page.waitForFunction(
			() => {
				const end = [...document.querySelectorAll("[data-flight='go'] .tray-end")].at(-1);
				const [slide] = end?.getAnimations() ?? [];
				if (!slide) {
					return null;
				}
				slide.pause();
				slide.currentTime = 33;
				return { gone: slide.effect?.getComputedTiming().progress ?? 1 };
			},
			undefined,
			{ polling: "raf" },
		);
		const first = await part.jsonValue();
		expect(first?.gone).toBeLessThan(0.05);
	});

	test("turned round half way, it goes back from where it is", async ({ page }) => {
		await open(page, ARTICLE);
		await page.mouse.move(5, 500);
		await page.waitForTimeout(500);
		/** How wide the glass is drawn, in each frame of a fold that is called back after 200 ms. */
		const seen = await page.evaluateHandle(() => {
			const widths: number[] = [];
			const tray = document.querySelector<HTMLElement>("[data-tray]");
			const start = performance.now();
			let isBack = false;
			const look = () => {
				if (tray && "flight" in tray.dataset) {
					const [left, right] = [...tray.querySelectorAll(".tray-end")].map((end) =>
						end.getBoundingClientRect(),
					);
					widths.push(right.right - left.left);
				}
				const passed = performance.now() - start;
				if (!isBack && passed > 200) {
					isBack = true;
					window.scrollTo({ top: 800, behavior: "instant" });
				}
				if (passed < 900) {
					requestAnimationFrame(look);
				}
			};
			window.scrollTo({ top: 900, behavior: "instant" });
			look();
			return widths;
		});
		await page.waitForTimeout(1000);
		await expect(page.locator("[data-tray]")).not.toHaveAttribute("data-flight");
		const widths = await seen.jsonValue();
		const least = Math.min(...widths);
		const turn = widths.indexOf(least);
		expect(widths.length).toBeGreaterThan(5);
		expect(least).toBeLessThan(widths[0] * 0.8);
		// Narrower up to the turn and wider after it: no jump to either end.
		const steps = widths.slice(1).map((w, i) => (i < turn ? widths[i] - w : w - widths[i]));
		expect(Math.min(...steps), widths.join(" ")).toBeGreaterThan(-0.5);
	});

	test("with forced colours too, only the ends of the glass have a border on the way", async ({
		page,
	}) => {
		await page.emulateMedia({ forcedColors: "active" });
		await open(page, ARTICLE);
		const tray = page.locator("[data-tray]");
		const border = () =>
			tray
				.locator(":scope > .border-glow-card")
				.evaluate((el) => getComputedStyle(el).borderTopColor);
		expect(await border()).not.toBe("rgba(0, 0, 0, 0)");
		await tray.evaluate((el) => {
			el.dataset.flight = "held";
		});
		expect(await border()).toBe("rgba(0, 0, 0, 0)");
	});

	test("on the way open, no word lies on another or beside the glass", async ({ page }) => {
		await open(page, ARTICLE);
		await page.mouse.move(5, 500);
		await scrollBy(page, 900);
		await expect.poll(() => width(page)).toBeLessThan(150);
		await expect(page.locator("[data-tray]")).not.toHaveAttribute("data-flight");
		await scrollBy(page, -120);
		// Stopped in the first frame it is seen in, whatever the machine is doing.
		await page.waitForFunction(
			() => {
				const moving = document
					.querySelector("[data-tray][data-flight]")
					?.getAnimations({ subtree: true });
				for (const a of moving ?? []) {
					a.pause();
					a.currentTime = 40;
				}
				return Boolean(moving?.length);
			},
			undefined,
			{ polling: "raf" },
		);
		const drawn = await page.evaluate(() => {
			const tray = document.querySelector("[data-tray]");
			const end = [...(tray?.querySelectorAll(".tray-end") ?? [])].at(-1);
			return {
				glasses: tray?.querySelectorAll(".tray-glass").length,
				edge: end?.getBoundingClientRect().right ?? 0,
				// What is seen of a word is where it and the item that cuts it off overlap.
				words: [...(tray?.querySelectorAll("[data-fold]") ?? [])].map((item) => {
					const box = item.getBoundingClientRect();
					const word = item.firstElementChild?.getBoundingClientRect();
					const isCut = getComputedStyle(item).overflowX === "clip";
					const right = word?.right ?? 0;
					return { left: word?.left ?? 0, right: isCut ? Math.min(right, box.right) : right };
				}),
			};
		});
		// In two pieces, each would blur what the other has drawn: a line in the middle.
		expect(drawn.glasses).toBe(1);
		expect(drawn.words.length).toBeGreaterThan(2);
		for (const [i, { right }] of drawn.words.entries()) {
			expect(right).toBeLessThanOrEqual((drawn.words[i + 1]?.left ?? drawn.edge) + 1);
		}
	});

	test("called back before it set off, it is at rest again", async ({ page }) => {
		await open(page, ARTICLE);
		await page.mouse.move(5, 500);
		await scrollBy(page, 900);
		await expect.poll(() => width(page)).toBeLessThan(150);
		const tray = page.locator("[data-tray]");
		await expect(tray).not.toHaveAttribute("data-flight");
		await tray.evaluate((el) => {
			el.dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse" }));
			el.dispatchEvent(new PointerEvent("pointerleave", { pointerType: "mouse" }));
		});
		await expect(tray).toHaveAttribute("data-tucked");
		await expect(tray).not.toHaveAttribute("data-flight");
	});

	test("reading on changes nothing in the page", async ({ page }) => {
		await open(page, "/docs/installation");
		await page.mouse.move(5, 500);
		await scrollBy(page, 300);
		await expect.poll(() => width(page)).toBeLessThan(150);
		const changes = await page.evaluateHandle(() => {
			const seen: string[] = [];
			new MutationObserver((records) => {
				seen.push(
					...records.map(({ target, attributeName }) => `${target.nodeName} ${attributeName}`),
				);
			}).observe(document, { subtree: true, attributes: true, childList: true });
			return seen;
		});
		for (let i = 0; i < 10; i++) {
			// oxlint-disable-next-line no-await-in-loop -- one scroll after the other
			await scrollBy(page, 5);
		}
		await page.waitForTimeout(100);
		expect(await changes.jsonValue()).toEqual([]);
	});

	test("on two lines, in a very narrow window, it still draws in and opens", async ({ page }) => {
		await page.setViewportSize({ width: 300, height: 700 });
		await open(page, ARTICLE);
		const tray = page.locator("[data-tray]");
		const height = () => tray.evaluate((el) => el.getBoundingClientRect().height);
		const full = await height();
		expect(full).toBeGreaterThan(60);
		await scrollBy(page, 900);
		await expect.poll(height).toBeLessThan(50);
		// The page has not moved, or that would open it again.
		await page.waitForTimeout(300);
		expect(await height()).toBeLessThan(50);
		await scrollBy(page, -120);
		await expect.poll(height).toBe(full);
	});

	test("a tap opens it before it follows a link", async ({ browser, baseURL }) => {
		const context = await browser.newContext({
			baseURL,
			viewport: { width: 390, height: 844 },
			hasTouch: true,
			isMobile: true,
		});
		const page = await context.newPage();
		await open(page, ARTICLE);
		const full = await width(page);
		await scrollBy(page, 900);
		await expect.poll(() => width(page)).toBeLessThan(full / 2);
		await page.touchscreen.tap(195, 30);
		await expect.poll(() => width(page)).toBe(full);
		await expect(page).toHaveURL(ARTICLE);
		await page.locator("[data-tray]").getByRole("link", { name: "Notes" }).tap();
		await expect(page).toHaveURL("/notes");
		await context.close();
	});
});

test.describe("the border glow", () => {
	test("follows the pointer round a card and goes out behind it", async ({ page }) => {
		await open(page, "/series");
		const card = page.locator("main .border-glow-card").first();
		const light = card.locator("> .edge-light");
		await expect(light).toHaveCSS("opacity", "0");
		const box = await card.boundingBox();
		if (!box) {
			throw new Error("no card");
		}
		await page.mouse.move(box.x + box.width - 4, box.y + box.height / 2);
		await expect
			.poll(() => light.evaluate((el) => Number(getComputedStyle(el).opacity)))
			.toBeGreaterThan(0.9);
		await page.mouse.move(2, 2);
		await expect(light).toHaveCSS("opacity", "0");
	});

	test("stands still on the tray: a pointer that moves over it changes nothing there", async ({
		page,
	}) => {
		await open(page, "/series");
		const tray = page.locator("[data-tray]");
		const light = tray.locator("> .border-glow-card > .edge-light");
		await expect(light).toHaveCSS("opacity", "0");
		const box = await tray.boundingBox();
		if (!box) {
			throw new Error("no tray");
		}
		const y = box.y + 3;
		await page.mouse.move(box.x + 20, y);
		await expect(light).toHaveCSS("opacity", "0.6");
		await tray.evaluate((el) => {
			el.dataset.changes = "0";
			new MutationObserver((changes) => {
				const others = changes.filter((c) => c.attributeName !== "data-changes");
				el.dataset.changes = String(Number(el.dataset.changes) + others.length);
			}).observe(el, { attributes: true, childList: true, subtree: true });
		});
		await page.mouse.move(box.x + box.width - 20, y, { steps: 12 });
		// The pointer has got there: a card that follows it would have been told by now.
		await page.waitForFunction(() => document.querySelector("[data-tray]:hover") !== null);
		await expect(tray).toHaveAttribute("data-changes", "0");
	});

	for (const size of [360, 640, 700, 1024, 1300]) {
		test(`does not make a ${size}px window scroll sideways, also with text at 200%`, async ({
			page,
		}) => {
			await page.setViewportSize({ width: size, height: 800 });
			for (const path of ["/", "/series"]) {
				await open(page, path);
				const overflow = () =>
					page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
				expect(await overflow()).toBeLessThanOrEqual(0);
				await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
				expect(await overflow()).toBeLessThanOrEqual(0);
			}
		});
	}
});

test.describe("page transitions", () => {
	test("pages opt into cross-document view transitions, the masthead stays put during them", async ({
		page,
	}) => {
		await open(page, "/");
		const css = await page.evaluate(() => {
			const texts: string[] = [];
			const collect = (rules: CSSRuleList) => {
				for (const rule of rules) {
					texts.push(rule.cssText);
					if ("cssRules" in rule) {
						collect((rule as CSSGroupingRule).cssRules);
					}
				}
			};
			for (const sheet of document.styleSheets) {
				try {
					collect(sheet.cssRules);
				} catch {
					// cross-origin sheet: unreadable, and not ours
				}
			}
			return texts.join("\n");
		});
		expect(css).toMatch(/@view-transition\s*\{\s*navigation:\s*auto/u);
		expect(css).toMatch(/view-transition-group\(masthead\)/u);
		expect(
			await page.locator("[data-tray]").evaluate((el) => getComputedStyle(el).viewTransitionName),
		).toBe("masthead");
	});

	test("a key pressed while the page is still changing opens its page", async ({ page }) => {
		await open(page, "/posts");
		const notes = await page
			.locator("[data-tray]")
			.getByRole("link", { name: "Notes" })
			.boundingBox();
		await page.evaluate(() => {
			const start = document.startViewTransition.bind(document);
			document.startViewTransition = (change) => {
				const transition = start(change);
				void transition.ready.then(() => {
					// So slow that it is still going when the press comes, on any machine.
					for (const animation of document.getAnimations()) {
						animation.playbackRate = 0.05;
					}
					document.documentElement.dataset.changing = "";
				});
				return transition;
			};
			document.addEventListener(
				"pointerdown",
				(e) => {
					sessionStorage.setItem("pressed", (e.target as Element).tagName);
				},
				{ capture: true },
			);
		});
		await page.locator(`main a[href="${POSTS[0].path}"]`).first().click();
		await page.locator("html[data-changing]").waitFor({ state: "attached" });
		await page.mouse.click((notes?.x ?? 0) + 20, (notes?.y ?? 0) + 18);
		await expect(page).toHaveURL("/notes");
		await expect(page.locator("h1")).toHaveText("Notes");
		// The browser had given it to the root.
		expect(await page.evaluate(() => sessionStorage.getItem("pressed"))).toBe("HTML");
	});

	test("no renderer starts while the page or the raised key is still moving", async ({ page }) => {
		await page.addInitScript(() => {
			const seen: string[] = [];
			Object.assign(globalThis, { seen });
			// oxlint-disable-next-line typescript/unbound-method -- called on the canvas below
			const original = HTMLCanvasElement.prototype.getContext;
			HTMLCanvasElement.prototype.getContext = function getContext(
				this: HTMLCanvasElement,
				...args
			) {
				const key = document.querySelector("[data-mark]")?.getAnimations() ?? [];
				seen.push(document.activeViewTransition || key.length > 0 ? "moving" : "still");
				return Reflect.apply(original, this, args) as null;
			};
		});
		await open(page, "/posts");
		await page.locator("[data-tray] a").first().click();
		await expect(page).toHaveURL("/");
		const seen = () => page.evaluate(() => (globalThis as unknown as { seen: string[] }).seen);
		await expect.poll(seen).not.toEqual([]);
		expect(await seen()).not.toContain("moving");
	});

	test("a list row and its article share their title name, so it can morph", async ({ page }) => {
		const post = POSTS.find((p) => p.slug === SLUG.post) ?? POSTS[0];
		const nameOf = (selector: string) =>
			page
				.locator(selector)
				.first()
				.evaluate((el) => {
					for (let node: Element | null = el; node; node = node.parentElement) {
						const name = getComputedStyle(node).viewTransitionName;
						if (name !== "none") {
							return name;
						}
					}
					return "none";
				});
		await open(page, "/posts");
		const onList = await nameOf(`main a[href="${post.path}"]`);
		expect(onList).toMatch(/^post-title-/u);
		await open(page, post.path);
		expect(await nameOf("h1")).toBe(onList);
	});

	test("no two visible elements share a name, whichever preview is showing", async ({ page }) => {
		await open(page, "/posts");
		const rows = page.locator("[data-glide-item]");
		for (const i of [0, 2]) {
			await rows.nth(i).hover();
			const names = await page.evaluate(() =>
				[...document.querySelectorAll("main *")]
					.filter((el) => el.checkVisibility())
					.map((el) => getComputedStyle(el).viewTransitionName)
					.filter((name) => name !== "none"),
			);
			expect(new Set(names).size).toBe(names.length);
		}
	});

	test("every list row has its own transition name (no two rows collide)", async ({ page }) => {
		await open(page, "/posts");
		const names = await page.locator("main a[href^='/posts/']").evaluateAll((els) =>
			els.flatMap((el) => {
				for (
					let node: Element | null = el;
					node && node.tagName !== "MAIN";
					node = node.parentElement
				) {
					const name = getComputedStyle(node).viewTransitionName;
					if (name !== "none") {
						return [name];
					}
				}
				return [];
			}),
		);
		expect(names.length).toBeGreaterThanOrEqual(POSTS.length);
		expect(new Set(names).size).toBe(names.length);
	});
});
