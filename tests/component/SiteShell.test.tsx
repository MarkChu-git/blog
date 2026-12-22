import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import SiteShell from "../../src/ui/SiteShell";
import { clearCookies, stubMatchMedia } from "./helpers";

const MENU = [
	{ label: "Home", url: "/" },
	{ label: "Writing", url: "/posts" },
];

function renderShell(props: Partial<Parameters<typeof SiteShell>[0]> = {}) {
	return render(
		<SiteShell
			siteTitle="Mark Chu"
			menu={MENU}
			pathname="/posts"
			isLoggedIn={false}
			year={2026}
			{...props}
		>
			<p>page body</p>
		</SiteShell>,
	);
}

const toggle = () => screen.getByRole("button", { name: /^Theme:/u });

const openDialog = () => document.querySelector("dialog[open]");

/** The palette belongs to the page, not to a render, so a test that opens it has to close it. */
async function closePalette() {
	if (openDialog()) {
		fireEvent.keyDown(document, { key: "k", metaKey: true });
	}
	await vi.waitUntil(() => !openDialog());
}

beforeAll(async () => {
	// The script reads the menu once, from the page it is loaded on.
	const { unmount } = renderShell();
	await import("../../src/scripts/shell");
	// Slow the first time; the tests below are not about that.
	await import("../../src/ui/CommandMenu");
	unmount();
});

beforeEach(() => {
	stubMatchMedia();
	vi.stubGlobal(
		"fetch",
		vi.fn<() => Promise<Response>>(() => Promise.resolve(Response.json({}))),
	);
});

afterEach(async () => {
	await closePalette();
	clearCookies();
	delete document.documentElement.dataset.theme;
	vi.unstubAllGlobals();
});

describe("siteShell layout", () => {
	it("renders the masthead, the page body in <main>, and a footer", () => {
		renderShell();
		expect(screen.getByRole("banner")).toBeInstanceOf(HTMLElement);
		expect(screen.getByRole("main").textContent).toBe("page body");
		expect(screen.getByRole("contentinfo")).toBeInstanceOf(HTMLElement);
	});
});

describe("siteShell theme wiring", () => {
	it("writes the cookie and updates the toggle when the mode changes", async () => {
		renderShell();
		await userEvent.setup().click(toggle());
		expect(document.cookie).toContain("theme=light");
		expect(toggle().getAttribute("aria-label")).toBe("Theme: Light. Switch to Dark.");
	});
});

describe("siteShell command palette", () => {
	it("opens on ⌘K and on Ctrl+K, in either letter case", async () => {
		renderShell();
		fireEvent.keyDown(document, { key: "k", metaKey: true });
		await expect(
			screen.findByRole("dialog", { name: "Search and commands" }),
		).resolves.toBeInstanceOf(HTMLElement);
		await closePalette();
		fireEvent.keyDown(document, { key: "K", ctrlKey: true });
		await expect(
			screen.findByRole("dialog", { name: "Search and commands" }),
		).resolves.toBeInstanceOf(HTMLElement);
	});

	it("cancels the browser's own ⌘K handling", () => {
		renderShell();
		const allowed = fireEvent.keyDown(document, { key: "k", metaKey: true });
		expect(allowed).toBe(false);
	});

	it("toggles closed on a second press", async () => {
		renderShell();
		fireEvent.keyDown(document, { key: "k", metaKey: true });
		const dialog = await screen.findByRole("dialog", { name: "Search and commands" });
		expect(dialog.hasAttribute("open")).toBe(true);
		fireEvent.keyDown(document, { key: "k", metaKey: true });
		await vi.waitFor(() => {
			expect(dialog.hasAttribute("open")).toBe(false);
		});
	});

	it("opens from the masthead search link", async () => {
		renderShell();
		await userEvent.setup().click(screen.getByRole("link", { name: "Search (⌘K)" }));
		await expect(
			screen.findByRole("dialog", { name: "Search and commands" }),
		).resolves.toBeInstanceOf(HTMLElement);
	});

	it("applies a theme picked in the palette to the page", async () => {
		renderShell();
		fireEvent.keyDown(document, { key: "k", metaKey: true });
		await userEvent.setup().click(await screen.findByRole("option", { name: "Theme: Dark" }));
		expect(document.cookie).toContain("theme=dark");
		expect(toggle().getAttribute("aria-label")).toBe("Theme: Dark. Switch to Auto.");
	});
});
