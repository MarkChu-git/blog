import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import SiteShell from "../../src/ui/SiteShell";
import { stubMatchMedia } from "./helpers";

// Escape between ⌘K and the palette's arrival. In a file of its own, because the script loads the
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
	await import("../../src/scripts/shell");
	await import("../../src/ui/CommandMenu");
});

beforeEach(() => {
	stubMatchMedia();
});

describe("siteShell while the palette loads", () => {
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
});
