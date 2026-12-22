import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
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

import SiteShell from "../../src/ui/SiteShell";
import { stubMatchMedia } from "./helpers";

// The palette is a lazy chunk. A deploy that replaces it under an open tab, or a dropped
// connection, makes the dynamic import reject: model that by making the module throw on load.
vi.mock(import("../../src/ui/CommandMenu"), () => {
	throw new Error("Failed to fetch dynamically imported module");
});

let assign: Mock<(url: string) => void>;

function renderShell() {
	return render(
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

/** Stubs `navigator.onLine`; the spy also shows when the failed import has been handled. */
function setOnline(online: boolean) {
	return vi.spyOn(navigator, "onLine", "get").mockReturnValue(online);
}

beforeAll(async () => {
	await import("../../src/scripts/shell");
});

beforeEach(() => {
	stubMatchMedia();
	assign = vi.fn<(url: string) => void>();
	vi.stubGlobal("location", { assign, pathname: "/" });
});

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

describe("siteShell when the palette chunk fails to load while online", () => {
	it("keeps the page mounted and sends the visitor to /search", async () => {
		setOnline(true);
		renderShell();
		fireEvent.keyDown(document, { key: "k", metaKey: true });
		await waitFor(() => {
			expect(assign).toHaveBeenCalledExactlyOnceWith("/search");
		});
		expect(screen.getByRole("main").textContent).toBe("page body");
		expect(screen.getByRole("banner")).toBeInstanceOf(HTMLElement);
		expect(screen.queryByRole("dialog")).toBeNull();
	});

	it("takes what was already typed along to /search", async () => {
		setOnline(true);
		renderShell();
		fireEvent.keyDown(document, { key: "k", metaKey: true });
		for (const key of ["a", "&", "b"]) {
			fireEvent.keyDown(document, { key });
		}
		await waitFor(() => {
			expect(assign).toHaveBeenCalledExactlyOnceWith("/search?q=a%26b");
		});
	});

	it("stays put when the visitor already closed the palette before the load failed", async () => {
		setOnline(true);
		renderShell();
		fireEvent.keyDown(document, { key: "k", metaKey: true });
		fireEvent.keyDown(document, { key: "k", metaKey: true });
		// Let the rejected import settle; there is no navigation to wait for.
		await act(async () => {
			await vi.dynamicImportSettled();
		});
		expect(assign).not.toHaveBeenCalled();
		expect(screen.getByRole("main").textContent).toBe("page body");
	});
});
