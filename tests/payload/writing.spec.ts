import { expect, test, type Page } from "@playwright/test";

/**
 * The models in tests/model say that the rules are right; this says that the editor keeps to them.
 * What went wrong here before was between the two: the name of the tab was never sent.
 */
const owner = { email: "owner@example.com", password: "only-for-this-test" };

test.beforeEach(async ({ request, context }) => {
	const first = await request.post("/api/users/first-register", {
		data: { ...owner, "confirm-password": owner.password },
	});
	if (!first.ok()) {
		await expect(await request.post("/api/users/login", { data: owner })).toBeOK();
	}
	const { cookies } = await request.storageState();
	await context.addCookies(cookies);
});

const saved = (page: Page) =>
	page.waitForResponse((answer) => answer.request().method() === "PATCH", { timeout: 15_000 });

async function write(page: Page, field: "title" | "excerpt", text: string) {
	const [answer] = await Promise.all([saved(page), page.locator(`#field-${field}`).fill(text)]);
	return answer.status();
}

async function make(page: Page, title: string) {
	await page.goto("/admin/collections/posts/create?locale=en");
	await page.waitForURL(/posts\/\d+/u);
	await expect(page.locator("#field-title")).toBeEnabled();
	expect(await write(page, "title", title)).toBe(200);
	return page.url();
}

const stored = async (page: Page, url: string) => {
	const id = /posts\/(\d+)/u.exec(url)?.[1];
	const answer = await page.request.get(`/api/posts/${id}?draft=true&depth=0&locale=en`);
	return (await answer.json()) as { title: string; excerpt: string; slug: string };
};

test("several drafts can be begun, and each is named after its title", async ({ page }) => {
	for (const name of ["First thoughts", "Second thoughts", "Third thoughts"]) {
		const url = await make(page, name);
		expect(await stored(page, url)).toMatchObject({
			slug: name.toLowerCase().replace(" ", "-"),
		});
	}
});

test("a tab does not write over what was written in another", async ({ context, page }) => {
	const url = await make(page, "Open twice");
	const other = await context.newPage();
	await other.goto(url);
	await expect(other.locator("#field-title")).toHaveValue("Open twice");

	expect(await write(page, "excerpt", "Written here")).toBe(200);
	expect(await write(page, "excerpt", "Written here, and more")).toBe(200);
	expect(await write(other, "title", "Written there")).toBe(409);
	expect(await stored(page, url)).toMatchObject({
		title: "Open twice",
		excerpt: "Written here, and more",
	});
	await expect(other.getByText("changed in another tab")).toBeVisible();
	await expect(other.getByText("Not saved yet.")).toBeVisible({ timeout: 10_000 });

	other.on("dialog", (dialog) => dialog.accept());
	await other.reload();
	await expect(other.locator("#field-excerpt")).toHaveValue("Written here, and more");
	expect(await write(other, "title", "Written there")).toBe(200);
	expect(await write(page, "excerpt", "Too late")).toBe(409);
});

test("it says so while nothing is saved, and asks before one leaves", async ({ page }) => {
	await make(page, "Without a network");
	await page.route("**/api/posts/**", (route) =>
		route.request().method() === "PATCH" ? route.abort() : route.continue(),
	);
	await page.locator("#field-excerpt").fill("Nobody hears this");
	await expect(page.getByText("Not saved yet.")).toBeVisible({ timeout: 10_000 });
	await page.locator('a[href*="/collections/notes"]').first().click();
	await expect(page.getByText("Leave without saving")).toBeVisible();
	await page.getByRole("button", { name: "Stay on this page" }).click();

	await page.unroute("**/api/posts/**");
	expect(await write(page, "excerpt", "Heard again")).toBe(200);
	await expect(page.getByText("Not saved yet.")).toBeHidden();
});

test("nothing is published under an address nobody chose", async ({ page, request }) => {
	const url = await make(page, "只有中文的标题");
	const { slug } = await stored(page, url);
	expect(slug).toMatch(/^draft-/u);
	await page.locator("#action-save").click();
	await expect(page.getByText("Write an address for this entry").first()).toBeVisible();
	const visit = await request.get(`/posts/${slug}`);
	expect(visit.status()).toBe(404);
});

test("a published post keeps its address, and an old version can be taken back", async ({
	page,
}) => {
	const url = await make(page, "It goes out");
	const id = /posts\/(\d+)/u.exec(url)?.[1];
	const [published] = await Promise.all([saved(page), page.locator("#action-save").click()]);
	expect(published.status()).toBe(200);
	await expect(await page.request.get("/posts/it-goes-out")).toBeOK();
	expect(await write(page, "title", "It has another title")).toBe(200);
	expect(await stored(page, url)).toMatchObject({ slug: "it-goes-out" });

	const versions = await page.request.get(
		`/api/posts/versions?where[parent][equals]=${id}&sort=createdAt&depth=0`,
	);
	const { docs } = (await versions.json()) as { docs: { id: number }[] };
	await expect(await page.request.post(`/api/posts/versions/${docs[0].id}?draft=true`)).toBeOK();
	await page.reload();
	await expect(page.locator("#field-title")).toBeEnabled();
	expect(await write(page, "excerpt", "And it goes on")).toBe(200);
});
