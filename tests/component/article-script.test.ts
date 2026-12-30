import {
	afterEach,
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
	vi,
	type Mock,
} from "vite-plus/test";

import { stubMatchMedia } from "./helpers";

// src/features/article/article.ts is a side-effect module: it wires document listeners once on import and
// decorates the code blocks present at that moment. So the DOM is prepared first, then imported once.
const codeBlock = (id: string, code: string) =>
	`<div class="code-block" id="${id}"><pre>${code}</pre></div>`;

beforeAll(async () => {
	stubMatchMedia();
	document.body.innerHTML = `${codeBlock("a", "const x = 1;\n")}${codeBlock("b", "line1\nline2")}
		<div class="code-block" id="c"><pre>z</pre><button class="code-copy">Copy</button></div>
		<div class="prose"><img id="zoomable" src="/small.png" alt="A diagram"></div>
		<div class="prose"><a href="/x"><img id="linked" src="/l.png" alt="linked"></a></div>
		<div class="prose"><details><summary><img id="cover" src="/c.png" alt=""></summary></details></div>
		<img id="outside" src="/o.png" alt="outside">`;
	await import("../../src/features/article/article");
});

const copyButton = (id: string) => document.querySelector<HTMLButtonElement>(`#${id} .code-copy`);

let writeText: Mock<(text: string) => Promise<void>>;

beforeEach(() => {
	stubMatchMedia();
	writeText = vi.fn<(text: string) => Promise<void>>(() => Promise.resolve());
	Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
});

afterEach(() => {
	vi.useRealTimers();
	document.querySelector(".zoom-layer")?.remove();
	// Leave the module's overlay state clean by dispatching Escape.
	document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
});

describe("code block copy button", () => {
	it("adds an accessible Copy button to each code block on load", () => {
		const button = copyButton("a");
		expect(button?.textContent).toBe("Copy");
		expect(button?.getAttribute("aria-label")).toBe("Copy code to clipboard");
		expect(button?.getAttribute("type")).toBe("button");
	});

	it("copies the code without its trailing newline and confirms", async () => {
		copyButton("a")?.click();
		await vi.waitFor(() => {
			expect(copyButton("a")?.textContent).toBe("Copied");
		});
		expect(writeText).toHaveBeenCalledExactlyOnceWith("const x = 1;");
		expect(copyButton("a")?.dataset.done).toBe("");
	});

	it("asks the user to copy manually when the clipboard is unavailable", async () => {
		writeText.mockRejectedValueOnce(new Error("denied"));
		copyButton("b")?.click();
		await vi.waitFor(() => {
			expect(copyButton("b")?.textContent).toBe("Press ⌘C");
		});
	});

	it("goes back to Copy after a moment", async () => {
		vi.useFakeTimers();
		copyButton("a")?.click();
		await vi.advanceTimersByTimeAsync(0);
		expect(copyButton("a")?.textContent).toBe("Copied");
		await vi.advanceTimersByTimeAsync(1600);
		expect(copyButton("a")?.textContent).toBe("Copy");
		expect(copyButton("a")?.dataset.done).toBeUndefined();
	});
});

const click = (id: string) => {
	document.querySelector<HTMLElement>(`#${id}`)?.click();
};

describe("image zoom", () => {
	it("opens a labelled dialog with a full-size copy of a prose image", () => {
		click("zoomable");
		const layer = document.querySelector(".zoom-layer");
		expect(layer?.getAttribute("role")).toBe("dialog");
		expect(layer?.getAttribute("aria-label")).toBe("A diagram");
		expect(layer?.querySelector("img")?.getAttribute("src")).toContain("/small.png");
	});

	it("ignores images outside .prose / .article-zoom", () => {
		click("outside");
		// It opens what is behind it.
		click("cover");
		expect(document.querySelector(".zoom-layer")).toBeNull();
	});

	it("closes when the overlay is clicked", () => {
		click("zoomable");
		document.querySelector<HTMLElement>(".zoom-layer")?.click();
		expect(document.querySelector(".zoom-layer")).toBeNull();
	});

	it("reuses the transition API when available and animates through it", () => {
		const start = vi.fn<(update: () => void) => void>((update) => {
			update();
		});
		Object.defineProperty(document, "startViewTransition", { value: start, configurable: true });
		try {
			click("zoomable");
			expect(start).toHaveBeenCalledExactlyOnceWith(expect.any(Function));
			expect(document.querySelector(".zoom-layer")).not.toBeNull();
		} finally {
			Reflect.deleteProperty(document, "startViewTransition");
		}
	});
});
