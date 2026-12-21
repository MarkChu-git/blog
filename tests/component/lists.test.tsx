import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { EntryList } from "../../src/ui/EntryList";
import { PostIndex } from "../../src/ui/home/PostIndex";
import { PostsPage } from "../../src/ui/home/PostsPage";
import { NoteEntry } from "../../src/ui/lists/Notes";
import { NotFound } from "../../src/ui/lists/NotFound";
import { PostGrid, type PostCardData } from "../../src/ui/lists/PostGrid";
import { TermPage } from "../../src/ui/lists/TermPage";

const post = (over: Partial<PostCardData> = {}): PostCardData => ({
	href: "/posts/hello",
	title: "Hello",
	...over,
});

describe("postGrid", () => {
	it("renders one list item per post, linked", () => {
		render(<PostGrid posts={[post(), post({ href: "/posts/b", title: "Bee" })]} />);
		const items = screen.getAllByRole("listitem");
		expect(items).toHaveLength(2);
		expect(screen.getByRole("link", { name: "Bee" }).getAttribute("href")).toBe("/posts/b");
	});

	it("renders a lazy image with its alt text and size", () => {
		const { container } = render(
			<PostGrid
				posts={[post({ image: { src: "/i.jpg", alt: "A view", width: 800, height: 500 } })]}
			/>,
		);
		const img = container.querySelector("img");
		expect(img?.getAttribute("alt")).toBe("A view");
		expect(img?.getAttribute("loading")).toBe("lazy");
		expect(img?.getAttribute("height")).toBe("500");
	});

	it("joins date and reading time with a middle dot", () => {
		render(<PostGrid posts={[post({ date: "2026-12-20T12:00:00Z", readingTime: 4 })]} />);
		expect(screen.getByText("December 20, 2026 · 4 min")).toBeInstanceOf(HTMLElement);
	});

	it("caps the visible tag chips at two", () => {
		render(
			<PostGrid
				posts={[
					post({
						tags: [
							{ label: "one", href: "/tag/one" },
							{ label: "two", href: "/tag/two" },
							{ label: "three", href: "/tag/three" },
						],
					}),
				]}
			/>,
		);
		expect(screen.getByText("one")).toBeInstanceOf(HTMLElement);
		expect(screen.getByText("two")).toBeInstanceOf(HTMLElement);
		expect(screen.queryByText("three")).toBeNull();
	});
});

describe("postIndex and PostsPage", () => {
	it("renders date, linked title, summary and tags for a row", () => {
		render(
			<PostIndex
				entries={[
					{
						href: "/posts/x",
						title: "Why X",
						summary: "Because.",
						date: "2026-02-03T00:00:00Z",
						tags: [{ label: "notes", href: "/tag/notes" }],
					},
				]}
			/>,
		);
		expect(screen.getByRole("link", { name: "Why X" }).getAttribute("href")).toBe("/posts/x");
		expect(screen.getByText("Because.")).toBeInstanceOf(HTMLElement);
		expect(screen.getByText("2026-02-03").tagName).toBe("TIME");
		expect(screen.getByRole("link", { name: "notes" })).toBeInstanceOf(HTMLElement);
	});

	it("derives the shared-element name from the post slug", () => {
		render(<PostIndex entries={[{ href: "/posts/my-slug", title: "T" }]} />);
		const heading = screen.getByRole("heading", { level: 3 });
		expect(heading.style.getPropertyValue("view-transition-name")).toBe("post-title-my-slug");
	});

	it("postsPage counts articles with correct pluralisation", () => {
		const row = { href: "/posts/a", title: "A", tags: [] };
		const { rerender } = render(<PostsPage posts={[row]} />);
		expect(screen.getByText("1 article, newest first.")).toBeInstanceOf(HTMLElement);
		rerender(<PostsPage posts={[row, { ...row, href: "/posts/b" }]} />);
		expect(screen.getByText("2 articles, newest first.")).toBeInstanceOf(HTMLElement);
	});
});

describe("notes", () => {
	it("renders the date as a <time> with an ISO dateTime", () => {
		render(<NoteEntry date="2026-06-07T00:00:00Z">body</NoteEntry>);
		const time = document.querySelector("time");
		expect(time?.getAttribute("datetime")).toBe("2026-06-07T00:00:00.000Z");
		expect(time?.textContent).toBe("June 7, 2026");
	});

	it("labels known growth stages and passes unknown ones through", () => {
		const { rerender } = render(<NoteEntry growth="seedling">x</NoteEntry>);
		expect(screen.getByText("Seedling")).toBeInstanceOf(HTMLElement);
		rerender(<NoteEntry growth="evergreen">x</NoteEntry>);
		expect(screen.getByText("Evergreen")).toBeInstanceOf(HTMLElement);
		rerender(<NoteEntry growth="compost">x</NoteEntry>);
		expect(screen.getByText("compost")).toBeInstanceOf(HTMLElement);
	});
});

describe("entryList and TagChips", () => {
	it("links a row only when it has an href", () => {
		render(<EntryList entries={[{ href: "/a", title: "Linked" }, { title: "Plain" }]} />);
		expect(screen.getByText("Linked").closest("a")?.getAttribute("href")).toBe("/a");
		expect(screen.getByText("Plain").closest("a")).toBeNull();
	});
});

describe("notFound and TermPage", () => {
	it("notFound explains and links home", () => {
		render(<NotFound />);
		expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("404");
		expect(screen.getByRole("link", { name: "Go back home" }).getAttribute("href")).toBe("/");
	});

	it("termPage shows the kind, the label and a pluralised count", () => {
		render(<TermPage kind="Tag" label="astro" posts={[post()]} emptyMessage="none" />);
		expect(screen.getByText("Tag")).toBeInstanceOf(HTMLElement);
		expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("astro");
		expect(screen.getByText("1 post")).toBeInstanceOf(HTMLElement);
	});
});
