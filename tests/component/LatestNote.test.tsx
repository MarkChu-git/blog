import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { LatestNote } from "../../src/ui/home/LatestNote";

const note = {
	href: "/notes#small",
	text: "Ship it small.",
	date: new Date(Date.UTC(2026, 11, 20, 12)),
};

describe("latestNote", () => {
	it("is its text, and its date leads to its place among the notes", () => {
		render(<LatestNote note={note} />);
		expect(screen.getByText("Ship it small.")).toBeInstanceOf(HTMLElement);
		expect(screen.queryByRole("heading")).toBeNull();
		const link = screen.getByRole("link", { name: "Dec 20, 2026" });
		expect(link.getAttribute("href")).toBe("/notes#small");
	});

	it("has its title as a heading, when it has one", () => {
		render(<LatestNote note={{ ...note, title: "On size" }} />);
		expect(screen.getByRole("heading", { level: 3, name: "On size" })).toBeInstanceOf(HTMLElement);
	});

	it("has no empty link without a date", () => {
		render(<LatestNote note={{ ...note, date: null }} />);
		expect(screen.queryByRole("link")).toBeNull();
	});
});
