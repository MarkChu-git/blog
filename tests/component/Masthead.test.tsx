import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { Masthead, type NavItem } from "../../src/ui/Masthead";
import type { ThemeMode } from "../../src/ui/theme-mode";
import { clearCookies, stubMatchMedia, watchClick } from "./helpers";

const MENU: NavItem[] = [
	{ label: "Home", url: "/" },
	{ label: "Writing", url: "/posts" },
	{ label: "Projects", url: "/projects" },
	{ label: "Elsewhere", url: "https://example.com", target: "_blank" },
];

function setup(props: Partial<Parameters<typeof Masthead>[0]> = {}) {
	const onModeChange = vi.fn<(mode: ThemeMode) => void>();
	const onSearch = vi.fn<() => void>();
	const utils = render(
		<Masthead
			siteTitle="Mark Chu"
			menu={MENU}
			pathname="/"
			isLoggedIn={false}
			mode="system"
			onModeChange={onModeChange}
			onSearch={onSearch}
			{...props}
		/>,
	);
	return { ...utils, onModeChange, onSearch };
}

beforeEach(() => {
	stubMatchMedia();
});

afterEach(() => {
	vi.unstubAllGlobals();
	clearCookies();
});

describe("masthead navigation", () => {
	it("renders every menu item as a link inside the Primary nav", () => {
		setup();
		const nav = screen.getByRole("navigation", { name: "Primary" });
		const links = within(nav).getAllByRole("link");
		expect(links.map((l) => l.textContent)).toStrictEqual([
			"Home",
			"Writing",
			"Projects",
			"Elsewhere",
		]);
		expect(links.map((l) => l.getAttribute("href"))).toStrictEqual([
			"/",
			"/posts",
			"/projects",
			"https://example.com",
		]);
	});

	it("marks only the matching item with aria-current=page", () => {
		setup({ pathname: "/posts" });
		const nav = screen.getByRole("navigation", { name: "Primary" });
		const current = within(nav)
			.getAllByRole("link")
			.filter((l) => l.getAttribute("aria-current") === "page");
		expect(current.map((l) => l.textContent)).toStrictEqual(["Writing"]);
	});

	it("does not treat a path that merely shares a prefix as current", () => {
		setup({ pathname: "/posts-archive" });
		expect(screen.getByRole("link", { name: "Writing" }).hasAttribute("aria-current")).toBe(false);
	});

	it("shows the Admin link only when logged in", () => {
		const { unmount } = setup({ isLoggedIn: false });
		expect(screen.queryByRole("link", { name: "Admin" })).toBeNull();
		unmount();
		setup({ isLoggedIn: true });
		expect(screen.getByRole("link", { name: "Admin" }).getAttribute("href")).toBe("/_emdash/admin");
	});
});

describe("masthead face", () => {
	it("leads home under the site's name, and is the current page there", () => {
		const { unmount } = setup({ pathname: "/" });
		const home = screen.getByRole("link", { name: "Mark Chu" });
		expect(home.getAttribute("href")).toBe("/");
		expect(home.getAttribute("aria-current")).toBe("page");
		unmount();
		setup({ pathname: "/posts" });
		expect(screen.getByRole("link", { name: "Mark Chu" }).hasAttribute("aria-current")).toBe(false);
	});
});

describe("masthead search link", () => {
	it("calls onSearch and cancels navigation on a plain click", async () => {
		const { onSearch } = setup();
		const link = screen.getByRole("link", { name: "Search (⌘K)" });
		const watch = watchClick();
		await userEvent.setup().click(link);
		watch.stop();
		expect(onSearch).toHaveBeenCalledExactlyOnceWith();
		expect(watch.seen.prevented).toBe(true);
	});

	it("lets ⌘/Ctrl/Shift clicks fall through to /search", () => {
		const { onSearch } = setup();
		const link = screen.getByRole("link", { name: "Search (⌘K)" });
		for (const modifier of [{ metaKey: true }, { ctrlKey: true }, { shiftKey: true }]) {
			const watch = watchClick();
			fireEvent.click(link, modifier);
			watch.stop();
			expect(watch.seen.prevented).toBe(false);
		}
		expect(onSearch).not.toHaveBeenCalled();
	});
});

describe("masthead theme toggle", () => {
	it("hands the next mode to onModeChange", async () => {
		const { onModeChange } = setup({ mode: "light" });
		await userEvent.setup().click(screen.getByRole("button", { name: /Theme:/u }));
		expect(onModeChange).toHaveBeenCalledWith("dark");
	});
});
