import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { EntryList } from "../../src/ui/EntryList";
import { PostIndex } from "../../src/ui/home/PostIndex";
import { PostsPage } from "../../src/ui/home/PostsPage";
import { NoteEntry } from "../../src/ui/lists/Notes";
import { NotFound } from "../../src/ui/lists/NotFound";
import { TermPage } from "../../src/ui/lists/TermPage";

const post = { href: "/posts/hello", title: "Hello", tags: [] };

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
		expect(screen.getByText("Feb 3, 2026").tagName).toBe("TIME");
		expect(screen.getByRole("link", { name: "notes" })).toBeInstanceOf(HTMLElement);
	});

	it("derives the shared-element name from the post slug", () => {
		render(<PostIndex entries={[{ href: "/posts/my-slug", title: "T" }]} />);
		const heading = screen.getByRole("heading", { level: 3 });
		expect(heading.style.getPropertyValue("view-transition-name")).toBe("post-title-my-slug");
	});

	it("draws a cover from the slug, or shows the post's own picture", () => {
		const image = { src: "/i.jpg", alt: "A view", width: 800, height: 500 };
		const { container } = render(
			<PostIndex
				entries={[
					{ href: "/posts/drawn", title: "Drawn" },
					{ href: "/posts/shot", title: "Shot", image },
				]}
			/>,
		);
		const covers = container.querySelectorAll<HTMLElement>(".cover");
		expect(covers).toHaveLength(2);
		expect(covers[0].querySelectorAll(".cover-block")).toHaveLength(7);
		expect(covers[0].style.getPropertyValue("view-transition-name")).toBe("post-cover-drawn");
		const img = covers[1].querySelector("img");
		// Decorative: the title is right next to it.
		expect(img?.getAttribute("alt")).toBe("");
		expect(img?.getAttribute("loading")).toBe("lazy");
		expect(img?.getAttribute("height")).toBe("500");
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
		// The cat stands in for the zero, so the number is the heading's label.
		expect(screen.getByRole("heading", { level: 1, name: "404" })).toBeInstanceOf(HTMLElement);
		expect(screen.getByRole("link", { name: "Go back home" }).getAttribute("href")).toBe("/");
	});

	it("termPage shows the kind, the label and a pluralised count", () => {
		render(<TermPage kind="Tag" label="astro" posts={[post]} emptyMessage="none" />);
		expect(screen.getByText("Tag")).toBeInstanceOf(HTMLElement);
		expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("astro");
		expect(screen.getByText("1 post")).toBeInstanceOf(HTMLElement);
	});
});
