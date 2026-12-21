import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import SiteShell from "../../src/ui/SiteShell";
import { clearCookies, setCookie, stubMatchMedia } from "./helpers";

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

beforeEach(() => {
	stubMatchMedia();
	vi.stubGlobal(
		"fetch",
		vi.fn<() => Promise<Response>>(() => Promise.resolve(Response.json({}))),
	);
});

afterEach(() => {
	clearCookies();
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
	it("starts from the theme cookie", () => {
		setCookie("theme=dark");
		renderShell();
		expect(toggle().getAttribute("aria-label")).toBe("Theme: Dark. Switch to Auto.");
	});

	it("writes the cookie and updates the toggle when the mode changes", async () => {
		renderShell();
		await userEvent.setup().click(toggle());
		expect(document.cookie).toContain("theme=light");
		expect(toggle().getAttribute("aria-label")).toBe("Theme: Light. Switch to Dark.");
	});
});

describe("siteShell command palette", () => {
	it("opens on ⌘K and on Ctrl+K, in either letter case", async () => {
		const { unmount } = renderShell();
		fireEvent.keyDown(document, { key: "k", metaKey: true });
		await expect(
			screen.findByRole("dialog", { name: "Search and commands" }),
		).resolves.toBeInstanceOf(HTMLElement);
		unmount();
		renderShell();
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

	it("keeps what is typed while the palette loads, and runs none of it as a shortcut", async () => {
		renderShell();
		fireEvent.keyDown(document, { key: "k", metaKey: true });
		for (const key of ["t", "a", "Backspace", "h", "e", "m", "e"]) {
			expect(fireEvent.keyDown(document, { key })).toBe(false);
		}
		const input = await screen.findByRole("combobox");
		await vi.waitFor(() => {
			expect(input).toHaveProperty("value", "theme");
		});
		expect(document.cookie).not.toContain("theme=");
	});

	it("gives up on Escape while the palette loads", async () => {
		renderShell();
		fireEvent.keyDown(document, { key: "k", metaKey: true });
		fireEvent.keyDown(document, { key: "x" });
		fireEvent.keyDown(document, { key: "Escape" });
		await act(async () => {
			await vi.dynamicImportSettled();
		});
		expect(document.querySelector("dialog[open]")).toBeNull();
		fireEvent.keyDown(document, { key: "k", metaKey: true });
		await expect(screen.findByRole("combobox")).resolves.toHaveProperty("value", "");
	});

	it("applies a theme picked in the palette to the page", async () => {
		renderShell();
		fireEvent.keyDown(document, { key: "k", metaKey: true });
		await userEvent.setup().click(await screen.findByRole("option", { name: "Theme: Dark" }));
		expect(document.cookie).toContain("theme=dark");
		expect(toggle().getAttribute("aria-label")).toBe("Theme: Dark. Switch to Auto.");
	});
});
