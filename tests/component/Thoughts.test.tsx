import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { Thoughts } from "../../src/ui/home/Thoughts";
import { wordsOf } from "../../src/ui/words";

const on = (day: number) => new Date(Date.UTC(2026, 11, day, 12));
const small = { id: "small", text: "Ship it small.", date: on(20) };
const late = { id: "late", text: "Sleep on it.", date: on(18) };

describe("thoughts", () => {
	it("are all there, over a ring with a stop and a date for each", () => {
		const { container } = render(<Thoughts label="Notes" thoughts={[small, late]} />);
		const texts = [...container.querySelectorAll("[data-thought]")].map((p) => p.textContent);
		expect(texts).toStrictEqual(["Ship it small.", "Sleep on it."]);
		const stops = [...container.querySelectorAll("[data-stop-at]")].map((s) => s.textContent);
		expect(stops).toStrictEqual(["Dec 20, 2026", "Dec 18, 2026"]);
	});

	it("say which one is in focus to who cannot see it", () => {
		render(<Thoughts label="Notes" thoughts={[small, late]} />);
		const slider = screen.getByRole("slider", { name: "Notes" });
		expect(slider.getAttribute("aria-valuemax")).toBe("2");
		expect(slider.getAttribute("aria-valuetext")).toBe("Dec 20, 2026: Ship it small.");
	});

	it("have no ring when there is only one, and nothing at all when there is none", () => {
		const { container, rerender } = render(<Thoughts label="Notes" thoughts={[small]} />);
		expect(screen.getByText("Ship it small.")).toBeInstanceOf(HTMLElement);
		expect(screen.queryByRole("slider")).toBeNull();
		rerender(<Thoughts label="Notes" thoughts={[]} />);
		expect(container.innerHTML).toBe("");
	});
});

describe("wordsOf", () => {
	it("cuts after each word, and keeps its punctuation and space with it", () => {
		expect(wordsOf("“Ship it,” small.", "en")).toStrictEqual(["“Ship ", "it,” ", "small."]);
	});

	it("knows where Chinese words end", () => {
		const words = wordsOf("今天把按钮挪了两个像素，然后找理由。", "zh");
		expect(words.length).toBeGreaterThan(5);
		expect(words).toContain("今天");
		expect(words.some((word) => /^[，。]/u.test(word))).toBe(false);
	});

	it("cuts a long text into few pieces, and loses nothing", () => {
		const text = "One more word and then another. ".repeat(20);
		const words = wordsOf(text, "en");
		expect(words.length).toBeLessThanOrEqual(20);
		expect(words.join("")).toBe(text);
		expect(wordsOf("", "en")).toStrictEqual([]);
	});
});
