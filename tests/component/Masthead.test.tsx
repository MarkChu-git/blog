import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { Masthead, type NavItem } from "../../src/ui/Masthead";
import { clearCookies, stubMatchMedia } from "./helpers";

const MENU: NavItem[] = [
	{ label: "Home", url: "/" },
	{ label: "Writing", url: "/posts" },
	{ label: "Series", url: "/series" },
	{ label: "Elsewhere", url: "https://example.com", target: "_blank" },
];

function setup(props: Partial<Parameters<typeof Masthead>[0]> = {}) {
	return render(
		<Masthead siteTitle="Mark Chu" menu={MENU} pathname="/" isLoggedIn={false} {...props} />,
	);
}

beforeEach(() => {
	stubMatchMedia();
});

afterEach(() => {
	vi.unstubAllGlobals();
	clearCookies();
});

const marks = (container: HTMLElement) =>
	[...container.querySelectorAll<HTMLElement>("[data-mark]")].map((mark) => mark.hidden);

describe("masthead navigation", () => {
	it("renders every menu item as a link inside the Primary nav", () => {
		setup();
		const nav = screen.getByRole("navigation", { name: "Primary" });
		const links = within(nav).getAllByRole("link");
		expect(links.map((l) => l.textContent)).toStrictEqual([
			"Home",
			"Writing",
			"Series",
			"Elsewhere",
		]);
		expect(links.map((l) => l.getAttribute("href"))).toStrictEqual([
			"/",
			"/posts",
			"/series",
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

	it("stands one key up, and keeps one in reserve on a page that is not in the menu", () => {
		const { container, unmount } = setup({ pathname: "/posts" });
		expect(marks(container)).toStrictEqual([false]);
		unmount();
		expect(marks(setup({ pathname: "/archive" }).container)).toStrictEqual([true]);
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

describe("masthead without its script", () => {
	it("still searches: the button is a link to the search page of the language", () => {
		const { unmount } = setup();
		expect(screen.getByRole("link", { name: "Search (⌘K)" }).getAttribute("href")).toBe("/search");
		unmount();
		setup({ locale: "zh" });
		expect(screen.getByRole("link", { name: "搜索（⌘K）" }).getAttribute("href")).toBe(
			"/zh/search",
		);
	});
});
