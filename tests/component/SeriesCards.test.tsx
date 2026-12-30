import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { SeriesCards } from "../../src/features/series/SeriesCards";
import { SeriesIndex } from "../../src/features/series/SeriesIndex";

const parts = (n: number) =>
	Array.from({ length: n }, (_, i) => ({ title: `Post ${i + 1}`, href: `/posts/${i + 1}` }));
const card = (n: number) => ({ title: "Tools", href: "/series/tools", parts: parts(n) });
const hrefs = () => screen.getAllByRole("link").map((a) => a.getAttribute("href"));

describe("seriesCards", () => {
	it("lists the posts of a series in order, with their number", () => {
		render(<SeriesCards series={[{ ...card(3), description: "What I use" }]} level={3} />);
		expect(screen.getByRole("heading", { level: 3, name: "Tools" })).toBeInstanceOf(HTMLElement);
		expect(screen.getByText("What I use")).toBeInstanceOf(HTMLElement);
		expect(screen.getByText("3 posts")).toBeInstanceOf(HTMLElement);
		expect(hrefs()).toStrictEqual(["/series/tools", "/posts/1", "/posts/2", "/posts/3"]);
	});

	it("shows five of five, and four of six with a line for the rest", () => {
		const { rerender } = render(<SeriesCards series={[card(5)]} />);
		expect(hrefs()).toHaveLength(6);
		expect(screen.queryByText(/more/u)).toBeNull();
		rerender(<SeriesCards series={[card(6)]} />);
		expect(hrefs()).toHaveLength(6);
		expect(screen.getByRole("link", { name: "2 more" }).getAttribute("href")).toBe("/series/tools");
	});

	it("shows the cover of a series that has one, and nothing in the place of one that has none", () => {
		const image = { src: "/tools.jpg", alt: "Tools on a wall", width: 1600, height: 900 };
		const { container } = render(<SeriesCards series={[{ ...card(1), image }, card(2)]} />);
		const pictures = [...container.querySelectorAll("img")].map((img) => img.getAttribute("src"));
		expect(pictures).toStrictEqual(["/tools.jpg"]);
		// The title beside it says what it leads to.
		expect(screen.queryByRole("img", { name: "Tools on a wall" })).toBeNull();
	});

	it("counts in Chinese on a Chinese page", () => {
		render(<SeriesCards locale="zh" series={[card(7)]} />);
		expect(screen.getByText("7 篇文章")).toBeInstanceOf(HTMLElement);
		expect(screen.getByRole("link", { name: "还有 3 篇" })).toBeInstanceOf(HTMLElement);
	});
});

describe("seriesIndex", () => {
	it("opens with the title and introduction it is given, then the series", () => {
		render(<SeriesIndex intro={{ title: "Sets", description: "In order" }} series={[card(1)]} />);
		expect(screen.getByRole("heading", { level: 1, name: "Sets" })).toBeInstanceOf(HTMLElement);
		expect(screen.getByText("In order")).toBeInstanceOf(HTMLElement);
		const item = screen.getByRole("article");
		expect(within(item).getByRole("heading", { level: 2 }).textContent).toBe("Tools");
		expect(within(item).getByText("1 post")).toBeInstanceOf(HTMLElement);
	});

	it("says so when there is no series", () => {
		render(<SeriesIndex intro={{ title: "Sets" }} series={[]} />);
		expect(screen.getByText("No series yet.")).toBeInstanceOf(HTMLElement);
		expect(screen.queryByRole("article")).toBeNull();
	});
});
