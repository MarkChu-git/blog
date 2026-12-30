import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vite-plus/test";

import ArticleOutline from "../../src/features/article/ArticleOutline";
import { nextFrame, stubMatchMedia, win } from "./helpers";

interface Spec {
	tag: "h2" | "h3" | "h4";
	text: string;
	id?: string;
	top?: number;
}

const tops = new Map<HTMLElement, number>();

/** Build `<div class="prose">` with the given headings; each reports a stubbed `top`. */
function mountProse(specs: Spec[], className = "prose") {
	const root = document.createElement("div");
	root.className = className;
	for (const spec of specs) {
		const el = document.createElement(spec.tag);
		el.textContent = spec.text;
		if (spec.id) {
			el.id = spec.id;
		}
		tops.set(el, spec.top ?? 1000);
		el.getBoundingClientRect = () => ({ top: tops.get(el) ?? 1000 }) as DOMRect;
		root.appendChild(el);
	}
	document.body.appendChild(root);
	return root;
}

const current = () =>
	screen
		.getAllByRole("button")
		.filter((b) => b.getAttribute("aria-current") === "true")
		.map((b) => b.textContent);

let scrollIntoView: Mock<(options: ScrollIntoViewOptions) => void>;

beforeEach(() => {
	stubMatchMedia();
	scrollIntoView = vi.fn<(options: ScrollIntoViewOptions) => void>();
	Element.prototype.scrollIntoView = scrollIntoView;
});

afterEach(() => {
	document.body.innerHTML = "";
	tops.clear();
	history.replaceState(null, "", "/");
	vi.unstubAllGlobals();
});

describe("articleOutline structure", () => {
	it("renders nothing when the page has no .prose container", () => {
		const { container } = render(<ArticleOutline />);
		expect(container.innerHTML).toBe("");
	});

	it("labels the outline and lists every heading", async () => {
		mountProse([
			{ tag: "h2", text: "Intro" },
			{ tag: "h2", text: "Setup" },
			{ tag: "h3", text: "Install" },
			{ tag: "h3", text: "Configure" },
		]);
		render(<ArticleOutline />);
		await screen.findByText("On this page");
		expect(screen.getAllByRole("button").map((b) => b.textContent)).toStrictEqual([
			"Intro",
			"Setup",
			"Install",
			"Configure",
		]);
	});

	it("gives headings without an id a positional one and keeps existing ids", async () => {
		const root = mountProse([
			{ tag: "h2", text: "One" },
			{ tag: "h2", text: "Two", id: "custom" },
			{ tag: "h3", text: "Three" },
		]);
		render(<ArticleOutline />);
		await screen.findByText("On this page");
		expect([...root.children].map((h) => h.id)).toStrictEqual(["heading-0", "custom", "heading-2"]);
	});

	it("skips headings with no visible text", async () => {
		const root = mountProse([
			{ tag: "h2", text: "   " },
			{ tag: "h2", text: "Real" },
		]);
		render(<ArticleOutline />);
		await screen.findByText("On this page");
		expect(screen.getAllByRole("button").map((b) => b.textContent)).toStrictEqual(["Real"]);
		expect(root.children).toHaveLength(2);
	});

	it("nests h3s under the preceding h2 as an expandable section", async () => {
		mountProse([
			{ tag: "h2", text: "Section" },
			{ tag: "h3", text: "Branch A" },
			{ tag: "h3", text: "Branch B" },
		]);
		render(<ArticleOutline />);
		const head = await screen.findByRole("button", { name: "Section" });
		expect(head.getAttribute("aria-expanded")).toBe("true");
		expect(screen.getByRole("button", { name: "Branch A" })).toBeInstanceOf(HTMLElement);
	});
});

describe("articleOutline scroll-spy", () => {
	const specs: Spec[] = [
		{ tag: "h2", text: "Alpha", top: -400 },
		{ tag: "h2", text: "Beta", top: -50 },
		{ tag: "h2", text: "Gamma", top: 600 },
	];

	it("marks the last heading that has scrolled past the offset", async () => {
		mountProse(specs);
		render(<ArticleOutline />);
		await screen.findByText("On this page");
		expect(current()).toStrictEqual(["Beta"]);
	});

	it("falls back to the first heading before any has been reached", async () => {
		mountProse([
			{ tag: "h2", text: "Alpha", top: 500 },
			{ tag: "h2", text: "Beta", top: 900 },
		]);
		render(<ArticleOutline />);
		await screen.findByText("On this page");
		expect(current()).toStrictEqual(["Alpha"]);
	});

	it("treats a heading exactly at the offset as reached", async () => {
		mountProse([
			{ tag: "h2", text: "Alpha", top: -10 },
			{ tag: "h2", text: "Beta", top: 112 },
			{ tag: "h2", text: "Gamma", top: 113 },
		]);
		render(<ArticleOutline />);
		await screen.findByText("On this page");
		expect(current()).toStrictEqual(["Beta"]);
	});

	it("follows scroll events", async () => {
		const root = mountProse(specs);
		render(<ArticleOutline />);
		await screen.findByText("On this page");
		const [alpha, beta, gamma] = [...root.children] as HTMLElement[];
		tops.set(alpha, -900);
		tops.set(beta, -500);
		tops.set(gamma, 20);
		fireEvent.scroll(win());
		await nextFrame();
		expect(current()).toStrictEqual(["Gamma"]);
	});
});

describe("articleOutline navigation", () => {
	const specs: Spec[] = [
		{ tag: "h2", text: "Alpha", top: -400 },
		{ tag: "h3", text: "Alpha child", top: -300 },
		{ tag: "h2", text: "Beta", top: 500 },
	];

	it("scrolls the clicked heading into view smoothly", async () => {
		const root = mountProse(specs);
		render(<ArticleOutline />);
		await userEvent.setup().click(await screen.findByRole("button", { name: "Alpha child" }));
		expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({ behavior: "smooth", block: "start" });
		expect(scrollIntoView.mock.contexts[0]).toBe(root.children[1]);
	});

	it("writes the heading id to the URL hash without adding history", async () => {
		mountProse(specs);
		const length = history.length;
		render(<ArticleOutline />);
		await userEvent.setup().click(await screen.findByRole("button", { name: "Beta" }));
		expect(location.hash).toBe("#heading-2");
		expect(history).toHaveLength(length);
	});

	it("keeps the clicked row active while the page is still scrolling", async () => {
		mountProse(specs);
		render(<ArticleOutline />);
		await userEvent.setup().click(await screen.findByRole("button", { name: "Beta" }));
		fireEvent.scroll(win());
		await nextFrame();
		expect(current()).toStrictEqual(["Beta"]);
	});

	it("lets the spy take over again once the pin expires", async () => {
		const now = vi.spyOn(performance, "now");
		now.mockReturnValue(1000);
		mountProse(specs);
		render(<ArticleOutline />);
		await userEvent.setup().click(await screen.findByRole("button", { name: "Beta" }));
		now.mockReturnValue(2500);
		fireEvent.scroll(win());
		await waitFor(() => {
			expect(current()).toStrictEqual(["Alpha child"]);
		});
	});

	it("scrolls to a section when its head is toggled open", async () => {
		mountProse(specs);
		render(<ArticleOutline />);
		const head = await screen.findByRole("button", { name: "Alpha" });
		const user = userEvent.setup();
		await user.click(head); // collapses: no scroll
		expect(scrollIntoView).not.toHaveBeenCalled();
		await user.click(head); // re-opens: scrolls to the h2
		expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({ behavior: "smooth", block: "start" });
		expect(location.hash).toBe("#heading-0");
	});
});
