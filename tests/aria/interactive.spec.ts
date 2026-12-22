import { expect, test } from "@playwright/test";

import { ARTICLE } from "../e2e/helpers";
import { openPalette, openStable } from "../support/stabilize";

test.describe("command palette", () => {
	test("is not in the accessibility tree until it is opened", async ({ page }) => {
		await openStable(page, "/", "light");
		await expect(page.getByRole("dialog")).toHaveCount(0);
		await expect(page.getByRole("combobox")).toHaveCount(0);
	});

	test("opens as a labelled dialog with a combobox and grouped options", async ({ page }) => {
		await openStable(page, "/", "light");
		await openPalette(page);
		await expect(page.getByRole("dialog")).toMatchAriaSnapshot(`
			- dialog "Search and commands":
			  - combobox "Search commands" [expanded]
			  - listbox "Commands":
			    - group "Go to":
			      - option "Writing"
			      - option "Notes"
			      - option "Projects"
			      - option "About"
			      - option "Archive"
			      - option "RSS feed"
			    - group "Appearance":
			      - 'option "Theme: Light"'
			      - 'option "Theme: Dark"'
			      - 'option "Theme: System"'
		`);
	});

	test("the combobox takes focus and announces the active option", async ({ page }) => {
		await openStable(page, "/", "light");
		await openPalette(page);
		const combobox = page.getByRole("combobox", { name: "Search commands" });
		await expect(combobox).toBeFocused();
		await expect(combobox).toHaveAttribute("aria-autocomplete", "list");
		await expect(combobox).toHaveAttribute("aria-expanded", "true");
		await page.keyboard.press("ArrowDown");
		const active = await combobox.getAttribute("aria-activedescendant");
		expect(active).toBeTruthy();
		await expect(page.locator(`[id="${active}"]`)).toHaveAttribute("role", "option");
	});

	test("typing narrows the listbox to a Writing group with the matching post", async ({ page }) => {
		await openStable(page, "/", "light");
		await openPalette(page);
		await page.keyboard.type("static", { delay: 20 });
		await expect(page.getByRole("dialog")).toMatchAriaSnapshot(`
			- dialog "Search and commands":
			  - combobox "Search commands" [expanded]: static
			  - listbox "Commands":
			    - group "Writing":
			      - option "The Case for Static"
		`);
	});
});

test.describe("theme toggle", () => {
	test("its icon is decorative: the button has a name and one hidden svg on show", async ({
		page,
	}) => {
		await openStable(page, "/", "light");
		const toggle = page.getByRole("button", { name: /^Theme:/u });
		await expect(toggle.locator("svg:visible")).toHaveCount(1);
		await expect(toggle.locator("svg:not([aria-hidden=true])")).toHaveCount(0);
	});
});

test.describe("article", () => {
	test("the table of contents is a navigation of buttons with one expanded section", async ({
		page,
	}) => {
		await openStable(page, ARTICLE, "light");
		await expect(page.locator(".branched-menu")).toMatchAriaSnapshot(`
			- navigation:
			  - button "The moving pieces" [expanded]
			  - button "Why colocation matters"
			  - button "The deploy"
			  - button "Seeding production without regret"
			  - button "Where this leaves us"
		`);
	});

	test("choosing a TOC heading moves aria-current to it and keeps the tree expandable", async ({
		page,
	}) => {
		await openStable(page, ARTICLE, "light");
		const first = page.getByRole("button", { name: "The moving pieces" });
		await expect(first).toHaveAttribute("aria-expanded", "true");
		const target = page.getByRole("button", { name: "The deploy" });
		await expect(target).not.toHaveAttribute("aria-current", "true");
		await target.click();
		await expect(target).toHaveAttribute("aria-current", "true");
		await expect(first).not.toHaveAttribute("aria-current", "true");
		await expect(first).toHaveAttribute("aria-expanded", /^(true|false)$/u);
	});

	test("the post is described by a series navigation and a pager", async ({ page }) => {
		await openStable(page, ARTICLE, "light");
		const series = page.getByRole("navigation", { name: "Series navigation" });
		await expect(series).toMatchAriaSnapshot(`
			- navigation "Series navigation":
			  - group: Part 3 of 3 in EmDash from Scratch
		`);
		await series.getByText("Part 3 of 3").click();
		await expect(series.getByRole("list")).toMatchAriaSnapshot(`
			  - list:
			    - listitem:
			      - link /1\\. EmDash from Scratch, Part 1/
			    - listitem:
			      - link /2\\. EmDash from Scratch, Part 2/
			    - listitem: /3\\. EmDash from Scratch, Part 3/
		`);
		await expect(series.getByRole("link", { name: "See the series" })).toHaveAttribute(
			"href",
			"/series/emdash-from-scratch",
		);
		await expect(page.getByRole("navigation", { name: "More posts" })).toBeVisible();
	});

	test("the details aside is labelled and says when, how long and which part", async ({ page }) => {
		await openStable(page, ARTICLE, "light");
		await expect(page.getByRole("complementary", { name: "Post details" })).toMatchAriaSnapshot(`
			- complementary "Post details":
			  - time
			  - text: /\\d+ min read/
			  - 'link "Part 3 of 3: EmDash from Scratch"':
			    - /url: /series/emdash-from-scratch
		`);
	});

	test("code blocks name their language and expose a labelled copy button", async ({ page }) => {
		await openStable(page, ARTICLE, "light");
		const block = page.locator(".code-block").first();
		await expect(block).toMatchAriaSnapshot(`
			- text: Bash
			- code
			- button "Copy code to clipboard": Copy
		`);
	});

	test("the callout is a complementary landmark with its label and body", async ({ page }) => {
		await openStable(page, ARTICLE, "light");
		await expect(page.locator("aside.callout")).toMatchAriaSnapshot(`
			- complementary:
			  - text: WASM and Workers
			  - paragraph: /Shiki's JavaScript regex engine/
		`);
	});

	test("the comment form has labelled, required fields and a submit button", async ({ page }) => {
		await openStable(page, ARTICLE, "light");
		await expect(page.locator(".ec-comments")).toBeHidden();
		await expect(page.locator(".ec-comment-form")).toBeHidden();
		await page.getByText("Leave a comment").click();
		await expect(page.locator(".ec-comment-form")).toMatchAriaSnapshot(`
			- text: Name
			- textbox "Name" [required]
			- text: Email
			- textbox "Email" [required]
			- text: Comment
			- textbox "Comment" [required]
			- button "Post Comment"
		`);
	});

	test("headings form an outline: one h1 and a first h2 after it", async ({ page }) => {
		await openStable(page, ARTICLE, "light");
		const levels = await page
			.locator("main h1, main h2, main h3")
			.evaluateAll((hs) => hs.map((h) => h.tagName));
		expect(levels.filter((l) => l === "H1")).toHaveLength(1);
		expect(levels[0]).toBe("H1");
		expect(levels).toContain("H2");
	});
});

test.describe("lists, search and detail pages", () => {
	test("the search page exposes a search landmark with a labelled field and button", async ({
		page,
	}) => {
		await openStable(page, "/search", "light");
		await expect(page.getByRole("search")).toMatchAriaSnapshot(`
			- search:
			  - text: Search posts
			  - searchbox "Search posts"
			  - button /Search/
		`);
	});

	test("a search with results lists links to the matching posts", async ({ page }) => {
		await openStable(page, "/search?q=deploy", "light");
		await expect(
			page
				.getByRole("main")
				.getByRole("link", { name: /Deploying/u })
				.first(),
		).toBeVisible();
		await expect(page.getByRole("searchbox", { name: "Search posts" })).toHaveValue("deploy");
	});

	test("a project page has a breadcrumb and labels its external links", async ({ page }) => {
		await openStable(page, "/projects/dotfiles", "light");
		await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toMatchAriaSnapshot(`
			- navigation "Breadcrumb":
			  - list:
			    - listitem:
			      - link "Projects":
			        - /url: /projects
			    - listitem: Dotfiles
		`);
		await expect(page.getByRole("link", { name: /Source code/u })).toHaveAttribute(
			"href",
			"https://github.com/example/dotfiles",
		);
	});

	test("the projects list has in-site links only; a project's own links open new tabs", async ({
		page,
	}) => {
		await openStable(page, "/projects", "light");
		await expect(page.getByRole("main").locator("a[target='_blank']")).toHaveCount(0);
		await openStable(page, "/projects/emdash-blog-template", "light");
		const external = page.getByRole("link", { name: /^(Visit site|Source code)/u });
		expect(await external.count()).toBeGreaterThan(0);
		for (const link of await external.all()) {
			await expect(link).toHaveAttribute("target", "_blank");
			await expect(link).toHaveAttribute("rel", /noopener/u);
		}
	});

	test("a docs page has a sidebar of labelled section navs and a pager", async ({ page }) => {
		await openStable(page, "/docs/deploying-to-cloudflare", "light");
		await expect(page.getByRole("complementary")).toMatchAriaSnapshot(`
			- complementary:
			  - link "Docs":
			    - /url: /docs
			  - navigation "Getting Started":
			    - list:
			      - listitem:
			        - link "Installation"
			      - listitem:
			        - link "Configuration"
			  - navigation "Guides":
			    - list:
			      - listitem:
			        - link "Deploying to Cloudflare"
		`);
	});

	test("the docs index groups guides under h2 headings", async ({ page }) => {
		await openStable(page, "/docs", "light");
		await expect(page.getByRole("main")).toMatchAriaSnapshot(`
			- main:
			  - heading "Docs" [level=1]
			  - heading "Getting Started" [level=2]
			  - heading "Guides" [level=2]
		`);
	});

	test("the notes stream is a list of articles carrying a time element", async ({ page }) => {
		await openStable(page, "/notes", "light");
		const articles = page.getByRole("article");
		expect(await articles.count()).toBeGreaterThanOrEqual(3);
		for (const article of await articles.all()) {
			await expect(article.locator("time")).toHaveCount(1);
		}
	});

	test("a category page announces its kind, name and post count", async ({ page }) => {
		await openStable(page, "/category/development", "light");
		await expect(page.getByRole("main")).toMatchAriaSnapshot(`
			- main:
			  - text: Category
			  - heading "Development" [level=1]
			  - paragraph: /\\d+ posts/
		`);
	});

	test("the archive groups posts under year and month headings", async ({ page }) => {
		await openStable(page, "/archive", "light");
		await expect(page.getByRole("main")).toMatchAriaSnapshot(`
			- main:
			  - heading "Archive" [level=1]
			  - heading /\\d{4}/ [level=2]
			  - heading [level=3]
			  - list
		`);
	});

	test("the home page leads with an h1 and has Writing and Notes sections", async ({ page }) => {
		await openStable(page, "/", "light");
		await expect(page.getByRole("main")).toMatchAriaSnapshot(`
			- main:
			  - heading "Mark’s Blog" [level=1]
			  - heading "Writing" [level=2]
			  - link "All writing":
			    - /url: /posts
			  - heading "Notes" [level=2]
			  - link "All notes":
			    - /url: /notes
		`);
	});
});
