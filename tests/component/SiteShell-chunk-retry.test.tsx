import { fireEvent, render, screen } from "@testing-library/react";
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

// The first load of the palette chunk fails (a dropped connection, or a deploy replaced the file
// under an open tab); every later one works. React.lazy would cache the rejection for good, so the
// palette would stay dead until a reload. The shell must try again on the next ⌘K.
const state = vi.hoisted(() => ({ attempts: 0 }));

vi.mock(import("../../src/ui/CommandMenu"), () => {
	state.attempts += 1;
	if (state.attempts === 1) {
		throw new Error("Failed to fetch dynamically imported module");
	}
	return {
		default: ({ isOpen }: { isOpen: boolean }) =>
			isOpen ? <div role="dialog" aria-label="Command palette" /> : <div />,
	};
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

beforeAll(async () => {
	await import("../../src/scripts/shell");
});

beforeEach(() => {
	state.attempts = 0;
	stubMatchMedia();
	assign = vi.fn<(url: string) => void>();
	vi.stubGlobal("location", { assign, pathname: "/" });
	vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
});

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

describe("siteShell after one failed palette load", () => {
	it("opens the palette on the next ⌘K instead of staying dead until a reload", async () => {
		renderShell();

		fireEvent.keyDown(document, { key: "k", metaKey: true });
		await vi.waitFor(() => {
			expect(assign).toHaveBeenCalledExactlyOnceWith("/search");
		});
		expect(screen.queryByRole("dialog")).toBeNull();

		fireEvent.keyDown(document, { key: "k", metaKey: true });
		await expect(screen.findByRole("dialog")).resolves.toBeInstanceOf(HTMLElement);
		expect(state.attempts).toBe(2);
		expect(assign).toHaveBeenCalledExactlyOnceWith("/search");
	});
});
