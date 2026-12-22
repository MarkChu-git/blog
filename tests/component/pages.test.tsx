import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { SeriesNav } from "../../src/ui/article/ArticleFooter";
import { ArticleHeader } from "../../src/ui/article/ArticleHeader";
import { ArticleMeta } from "../../src/ui/article/ArticleMeta";
import type { ArticleMetaData } from "../../src/ui/article/types";
import { ArchivePage, type ArchiveYear } from "../../src/ui/home/ArchivePage";
import { HomePage } from "../../src/ui/home/HomePage";
import { Section } from "../../src/ui/home/Section";
import { DocsPage } from "../../src/ui/showcase/DocsPage";
import { ProjectDetail } from "../../src/ui/showcase/ProjectDetail";

const META: ArticleMetaData = {
	bylines: [],
	date: "December 20, 2026",
	dateTime: "2026-12-20T00:00:00.000Z",
	readingTime: 5,
	series: null,
};

describe("articleMeta", () => {
	it("shows date and reading time", () => {
		render(<ArticleMeta meta={META} />);
		expect(screen.getByText("December 20, 2026").getAttribute("datetime")).toBe(
			"2026-12-20T00:00:00.000Z",
		);
		expect(screen.getByText("5 min read")).toBeInstanceOf(HTMLElement);
	});

	it("links the series and reports the position", () => {
		render(
			<ArticleMeta
				meta={{ ...META, series: { label: "On Types", href: "/series/types", part: 2, total: 5 } }}
			/>,
		);
		expect(screen.getByRole("link", { name: "Part 2 of 5: On Types" }).getAttribute("href")).toBe(
			"/series/types",
		);
		expect(screen.getByText("Part 2 of 5")).toBeInstanceOf(HTMLElement);
	});
});

describe("articleHeader", () => {
	const base = { title: "Why", date: "Dec 1", dateTime: "2026-12-01", readingTime: 3 };

	it("renders one h1 with the shared-element name from the slug", () => {
		render(<ArticleHeader {...base} slug="why-it-works" />);
		const h1 = screen.getByRole("heading", { level: 1 });
		expect(h1.textContent).toBe("Why");
		expect(h1.style.getPropertyValue("view-transition-name")).toBe("post-title-why-it-works");
	});
});

describe("article footer and layout", () => {
	const parts = [
		{ title: "Intro", href: "/posts/intro", isCurrent: false },
		{ title: "Middle", href: "/posts/middle", isCurrent: true },
		{ title: "End", href: "/posts/end", isCurrent: false },
	];

	it("seriesNav says which part this is, and lists the parts once opened", () => {
		render(<SeriesNav series={{ label: "Saga", href: "/series/saga" }} parts={parts} />);
		const summary = screen.getByText("Part 2 of 3 in Saga");
		expect(summary.closest("details")?.open).toBe(false);
		fireEvent.click(summary);
		expect(summary.closest("details")?.open).toBe(true);
		const nav = screen.getByRole("navigation", { name: "Series navigation" });
		expect(within(nav).getByRole("link", { name: "1. Intro" }).getAttribute("href")).toBe(
			"/posts/intro",
		);
		expect(within(nav).queryByRole("link", { name: /Middle/u })).toBeNull();
		expect(nav.querySelector("[aria-current='page']")?.textContent).toBe("2. Middle");
	});
});

describe("home sections", () => {
	it("a section has an h2 and a link to everything in it", () => {
		render(
			<Section title="Writing" href="/posts" linkLabel="All writing">
				x
			</Section>,
		);
		const h2 = screen.getByRole("heading", { level: 2, name: "Writing" });
		expect(h2.textContent).toBe("Writing");
		expect(screen.getByRole("link", { name: /All writing/u }).getAttribute("href")).toBe("/posts");
	});

	it("homePage shows the empty-state prompt when nothing is published", () => {
		render(
			<HomePage
				series={[]}
				name="Mark"
				tagline="Writes things"
				hasAbout={false}
				posts={[]}
				thoughts={[]}
			/>,
		);
		expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Mark");
		expect(screen.getByRole("link", { name: "Write something." }).getAttribute("href")).toBe(
			"/_emdash/admin",
		);
	});

	it("homePage goes from the writing to the series to the thoughts", () => {
		render(
			<HomePage
				series={[{ title: "Tools", href: "/series/tools", parts: [] }]}
				name="Mark"
				tagline="t"
				hasAbout={false}
				posts={[{ href: "/posts/a", title: "Post A" }]}
				thoughts={[{ id: "a", text: "A thought" }]}
			/>,
		);
		const sections = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
		expect(sections).toStrictEqual(["Writing", "Series", "Notes"]);
	});

	it("homePage renders sections only for content that exists, and the About link on demand", () => {
		render(
			<HomePage
				series={[]}
				name="Mark"
				tagline="t"
				hasAbout
				posts={[{ href: "/posts/a", title: "Post A" }]}
				thoughts={[]}
			/>,
		);
		expect(screen.getByRole("heading", { level: 2, name: "Writing" })).toBeInstanceOf(HTMLElement);
		expect(screen.queryByRole("heading", { level: 2, name: "Notes" })).toBeNull();
		expect(screen.getByRole("link", { name: "About me" }).getAttribute("href")).toBe(
			"/pages/about",
		);
		expect(screen.queryByText(/Nothing published yet/u)).toBeNull();
	});
});

describe("archivePage", () => {
	const years: ArchiveYear[] = [
		{
			year: 2026,
			months: [{ name: "March", posts: [{ href: "/posts/a", title: "A", day: 5 }] }],
		},
		{
			year: 2025,
			months: [{ name: "December", posts: [{ href: "/posts/b", title: "B", day: 31 }] }],
		},
	];

	it("groups posts by year and month with zero-padded days", () => {
		render(<ArchivePage total={2} years={years} />);
		expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toStrictEqual([
			"2026",
			"2025",
		]);
		expect(screen.getByRole("heading", { level: 3, name: "March" })).toBeInstanceOf(HTMLElement);
		expect(screen.getByText("05")).toBeInstanceOf(HTMLElement);
		expect(screen.getByText("31")).toBeInstanceOf(HTMLElement);
	});
});

describe("showcase pages", () => {
	it("projectDetail renders its links as new-tab buttons", () => {
		render(
			<ProjectDetail
				title="Thing"
				stage="active"
				urlHref="https://thing.dev/"
				repoHref="https://github.com/me/thing"
			/>,
		);
		const visit = screen.getByRole("link", { name: "Visit site" });
		expect(visit.getAttribute("target")).toBe("_blank");
		expect(visit.getAttribute("rel")).toBe("noopener noreferrer");
		expect(screen.getByRole("link", { name: "Source code" }).getAttribute("href")).toBe(
			"https://github.com/me/thing",
		);
		expect(screen.getByText("Active")).toBeInstanceOf(HTMLElement);
	});

	const groups = [
		{
			label: "Guides",
			docs: [
				{ href: "/docs/a", title: "Alpha" },
				{ href: "/docs/b", title: "Beta" },
			],
		},
	];

	it("docsPage marks the current doc in the sidebar", () => {
		render(
			<DocsPage
				title="Alpha"
				updatedAt="2026-05-06T00:00:00Z"
				currentHref="/docs/a"
				groups={groups}
			/>,
		);
		const nav = screen.getByRole("navigation", { name: "Guides" });
		expect(within(nav).getByRole("link", { name: "Alpha" }).getAttribute("aria-current")).toBe(
			"page",
		);
		expect(within(nav).getByRole("link", { name: "Beta" }).hasAttribute("aria-current")).toBe(
			false,
		);
	});

	it("docsPage prints the last-updated date and prev/next cards", () => {
		render(
			<DocsPage
				title="Beta"
				updatedAt="2026-05-06T12:00:00Z"
				currentHref="/docs/b"
				groups={groups}
				prev={{ href: "/docs/a", title: "Alpha" }}
				next={null}
			/>,
		);
		expect(screen.getByText("Last updated May 6, 2026")).toBeInstanceOf(HTMLElement);
		expect(screen.getByRole("link", { name: "Previous: Alpha" }).getAttribute("href")).toBe(
			"/docs/a",
		);
		expect(screen.queryByRole("link", { name: /^Next:/u })).toBeNull();
	});
});
