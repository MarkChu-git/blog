import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { Thought, Thoughts } from "../../src/features/notes/Thoughts";

const on = (year: number, day: number) => new Date(Date.UTC(year, 11, day, 12));

describe("thoughts", () => {
	it("have a ring with a stop for each, and the year only where it changes", () => {
		const { container } = render(
			<Thoughts label="Notes" said="Ship it." dates={[on(2026, 20), on(2026, 18), on(2025, 30)]}>
				<p>Ship it.</p>
			</Thoughts>,
		);
		const stops = [...container.querySelectorAll("[data-stop-at]")].map((s) => s.textContent);
		expect(stops).toStrictEqual(["Dec 20", "Dec 18", "Dec 30, 2025"]);
	});

	it("say which one is in focus to who cannot see it", () => {
		render(<Thoughts label="Notes" said="Ship it." dates={[on(2026, 20), on(2026, 18)]} />);
		const slider = screen.getByRole("slider", { name: "Notes" });
		expect(slider.getAttribute("aria-valuemax")).toBe("2");
		expect(slider.getAttribute("aria-valuetext")).toBe("Dec 20: Ship it.");
	});

	it("have no ring when there is only one", () => {
		render(
			<Thoughts label="Notes" said="Ship it." dates={[on(2026, 20)]}>
				<p>Ship it.</p>
			</Thoughts>,
		);
		expect(screen.getByText("Ship it.")).toBeInstanceOf(HTMLElement);
		expect(screen.getByText("Dec 20, 2026")).toBeInstanceOf(HTMLElement);
		expect(screen.queryByRole("slider")).toBeNull();
	});

	it("lead to the rest of one that does not fit", () => {
		const { rerender } = render(<Thought i={0} look="text" rest="/notes#long" />);
		expect(screen.getByRole("link", { name: "Read on" }).getAttribute("href")).toBe("/notes#long");
		rerender(<Thought i={0} look="text" />);
		expect(screen.queryByRole("link")).toBeNull();
	});
});
