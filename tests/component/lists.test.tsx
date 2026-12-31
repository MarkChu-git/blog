import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { NoteEntry } from "../../src/features/notes/Notes";
import { PostIndex } from "../../src/features/posts/PostIndex";
import { PostsPage } from "../../src/features/posts/PostsPage";
import { TermPage } from "../../src/features/posts/TermPage";
import { NotFound } from "../../src/features/wall/NotFound";
import { EntryList } from "../../src/ui/EntryList";

const post = { href: "/posts/hello", title: "Hello" };

describe("postIndex and PostsPage", () => {
	it("a row is a linked title and a date; the excerpt waits in the preview and describes the link", () => {
		const { container } = render(
			<PostIndex
				entries={[
					{ href: "/posts/x", title: "Why X", summary: "Because.", date: "2026-02-03T00:00:00Z" },
				]}
			/>,
		);
		const link = screen.getByRole("link", { name: "Why X" });
		expect(link.getAttribute("href")).toBe("/posts/x");
		expect(screen.getByText("Feb 3, 2026").tagName).toBe("TIME");
		const summary = screen.getByText("Because.");
		expect(link.closest("li")?.contains(summary)).toBe(false);
		expect(link.getAttribute("aria-describedby")).toBe(summary.id);
		expect(container.querySelector("[data-preview]")?.contains(summary)).toBe(true);
	});

	it("has one preview per row, starting with the first, and none when there is nothing to show", () => {
		const { container, rerender } = render(
			<PostIndex
				entries={[
					{ href: "/posts/a", title: "A", summary: "a" },
					{ href: "/posts/b", title: "B" },
				]}
			/>,
		);
		const active = [...container.querySelectorAll<HTMLElement>("[data-preview]")].map((el) =>
			Object.hasOwn(el.dataset, "active"),
		);
		expect(active).toStrictEqual([true, false]);
		rerender(<PostIndex entries={[{ href: "/posts/a", title: "A" }]} />);
		expect(container.querySelector("[data-preview]")).toBeNull();
	});

	it("derives the shared-element name from the post slug", () => {
		render(<PostIndex entries={[{ href: "/posts/my-slug", title: "T" }]} />);
		const heading = screen.getByRole("heading", { level: 3 });
		expect(heading.style.getPropertyValue("view-transition-name")).toBe("post-title-my-slug");
	});

	it("shows a post's own picture beside its title, and makes nothing up without one", () => {
		const image = { src: "/i.jpg", alt: "A view", width: 800, height: 500 };
		const { container } = render(
			<PostIndex
				entries={[
					{ href: "/posts/plain", title: "Plain" },
					{ href: "/posts/shot", title: "Shot", image },
				]}
			/>,
		);
		const [plain, shot] = container.querySelectorAll("li");
		expect(plain.querySelector(".cover")).toBeNull();
		const cover = shot.querySelector<HTMLElement>(".cover");
		expect(cover?.style.getPropertyValue("view-transition-name")).toBe("post-cover-shot");
		const img = cover?.querySelector("img");
		// Decorative: the title is right next to it.
		expect(img?.getAttribute("alt")).toBe("");
		expect(img?.getAttribute("loading")).toBe("lazy");
		expect(img?.getAttribute("height")).toBe("500");
	});

	it("postsPage lists the posts under one h1, or says there are none", () => {
		const { rerender } = render(<PostsPage intro={{ title: "Writing" }} posts={[post]} />);
		expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Writing");
		expect(screen.getByRole("link", { name: "Hello" })).toBeInstanceOf(HTMLElement);
		rerender(<PostsPage intro={{ title: "Writing" }} posts={[]} />);
		expect(screen.getByText("Nothing here yet.")).toBeInstanceOf(HTMLElement);
	});
});

describe("notes", () => {
	it("renders the date as a <time> with an ISO dateTime", () => {
		render(<NoteEntry date="2026-06-07T00:00:00Z">body</NoteEntry>);
		const time = document.querySelector("time");
		expect(time?.getAttribute("datetime")).toBe("2026-06-07T00:00:00.000Z");
		expect(time?.textContent).toBe("June 7, 2026");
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

	it("termPage shows the kind and the label, and does not count what is under them", () => {
		render(<TermPage taxonomy="tag" label="astro" posts={[post]} />);
		expect(screen.getByText("Tag")).toBeInstanceOf(HTMLElement);
		expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("astro");
		expect(screen.queryByText("1 post")).toBeNull();
	});
});
