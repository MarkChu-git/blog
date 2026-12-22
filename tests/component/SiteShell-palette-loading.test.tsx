import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import SiteShell from "../../src/ui/SiteShell";
import { stubMatchMedia } from "./helpers";

// The time between ⌘K and the palette's arrival. In a file of its own, because the script loads the
// palette once per page.
function renderShell() {
	render(
		<SiteShell
			siteTitle="Mark Chu"
			menu={[{ label: "Home", url: "/" }]}
			pathname="/"
			isLoggedIn={false}
			year={2026}
		>
			<p>page body</p>
		</SiteShell>,
	);
}

beforeAll(async () => {
	renderShell();
	document.documentElement.dataset.theme = "dark";
	await import("../../src/scripts/shell");
	await import("../../src/ui/CommandMenu");
});

beforeEach(() => {
	stubMatchMedia();
});

describe("siteShell as the script arrives", () => {
	it("calls the theme button after the theme the page is already in", () => {
		expect(screen.getByRole("button", { name: /^Theme:/u }).getAttribute("aria-label")).toBe(
			"Theme: Dark. Switch to Auto.",
		);
	});
});

describe("siteShell while the palette loads", () => {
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
});
