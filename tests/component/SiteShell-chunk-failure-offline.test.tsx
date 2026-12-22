import { act, fireEvent, render, screen } from "@testing-library/react";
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

describe("siteShell when the palette chunk fails to load while offline", () => {
	it("stays on the page, still mounted, without navigating", async () => {
		const onLine = setOnline(false);
		renderShell();
		fireEvent.keyDown(document, { key: "k", metaKey: true });
		await vi.waitFor(() => {
			expect(onLine).toHaveBeenCalledWith();
		});
		await act(async () => {
			await Promise.resolve();
		});
		expect(assign).not.toHaveBeenCalled();
		expect(screen.getByRole("main").textContent).toBe("page body");
		expect(screen.queryByRole("dialog")).toBeNull();
	});
});
