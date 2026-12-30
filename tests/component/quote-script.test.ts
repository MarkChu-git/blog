import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vite-plus/test";

import { must } from "./helpers";

// src/features/article/quote.ts sets itself up on import when the page has an article.
let passageUrl: (base: string, selected: string) => string;
const writeText = vi.fn<(text: string) => Promise<void>>(async () => {
	await Promise.resolve();
});

beforeAll(async () => {
	document.body.innerHTML = `<article><div class="prose">
		<p id="words">A passage worth keeping, for a while.</p>
		<pre id="code">const answer = forty + two;</pre>
	</div></article>`;
	Range.prototype.getBoundingClientRect = () => new DOMRect(10, 200, 100, 20);
	Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
	({ passageUrl } = await import("../../src/features/article/quote"));
});

function select(id: string) {
	const range = document.createRange();
	range.selectNodeContents(must(document.querySelector(id)));
	const selection = must(getSelection());
	selection.removeAllRanges();
	selection.addRange(range);
	fireEvent.keyUp(document, { key: "Shift" });
}
const button = () => screen.queryByRole("button", { name: /link/iu });

describe("passageUrl", () => {
	it("quotes a short passage whole, without the page's own fragment", () => {
		expect(passageUrl("https://a.test/p#intro", "well-known,\t words")).toBe(
			"https://a.test/p#:~:text=well%2Dknown%2C%20words",
		);
	});

	it("addresses a long passage, or one across paragraphs, by its first and last words", () => {
		const words = Array.from({ length: 40 }, (_, i) => `w${i}`);
		const expected = "https://a.test/p#:~:text=w0%20w1%20w2%20w3%20w4,w35%20w36%20w37%20w38%20w39";
		expect(passageUrl("https://a.test/p", words.join(" "))).toBe(expected);
		expect(
			passageUrl(
				"https://a.test/p",
				`${words.slice(0, 5).join(" ")}\n${words.slice(35).join(" ")}`,
			),
		).toBe(expected);
	});
});

describe("the button", () => {
	it("appears for a selection in the text, not in code", () => {
		select("#code");
		expect(button()).toBeNull();
		select("#words");
		expect(button()).toBeInstanceOf(HTMLButtonElement);
	});

	it("copies the link and says so", async () => {
		select("#words");
		fireEvent.click(must(button()));
		await waitFor(() => {
			expect(must(button()).textContent).toBe("Link copied");
		});
		expect(writeText).toHaveBeenLastCalledWith(
			expect.stringContaining("#:~:text=A%20passage%20worth%20keeping"),
		);
	});
});
