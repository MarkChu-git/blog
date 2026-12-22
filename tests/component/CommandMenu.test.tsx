import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vite-plus/test";

import CommandMenu from "../../src/ui/CommandMenu";
import type { ThemeMode } from "../../src/ui/theme-mode";
import { stubMatchMedia } from "./helpers";

const MENU = [
	{ label: "Home", url: "/" },
	{ label: "Writing", url: "/posts" },
];

interface Hit {
	url: string;
	collection: string;
	title: string | null;
	slug?: string;
	snippet?: string;
}

const apiResponse = (items: Hit[]) => Response.json({ data: { items } });

let fetchMock: Mock<(url: string) => Promise<Response>>;
let assign: Mock<(url: string) => void>;

function setup(props: Partial<Parameters<typeof CommandMenu>[0]> = {}) {
	const onOpenChange = vi.fn<(open: boolean) => void>();
	const onModeChange = vi.fn<(mode: ThemeMode) => void>();
	render(
		<CommandMenu
			isOpen
			onOpenChange={onOpenChange}
			menu={MENU}
			onModeChange={onModeChange}
			{...props}
		/>,
	);
	return { onOpenChange, onModeChange };
}

const optionLabels = () => screen.queryAllByRole("option").map((o) => o.textContent);
const input = () => screen.getByRole("combobox");

beforeEach(() => {
	stubMatchMedia();
	fetchMock = vi.fn<(url: string) => Promise<Response>>(() => Promise.resolve(apiResponse([])));
	assign = vi.fn<(url: string) => void>();
	vi.stubGlobal("fetch", fetchMock);
	vi.stubGlobal("location", { assign });
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("commandMenu bootstrap list", () => {
	it("lists menu pages, built-in pages and theme commands before any query", async () => {
		setup();
		await screen.findByRole("option", { name: "Writing" });
		expect(optionLabels()).toStrictEqual([
			"Home",
			"Writing",
			"Archive",
			"RSS feed",
			"Theme: Light",
			"Theme: Dark",
			"Theme: System",
		]);
	});
});

describe("commandMenu filtering", () => {
	it("filters local commands by label, case-insensitively", async () => {
		setup();
		await userEvent.setup().type(input(), "THEME");
		await waitFor(() => {
			expect(optionLabels()).toStrictEqual(["Theme: Light", "Theme: Dark", "Theme: System"]);
		});
	});

	it("queries the search API with an encoded term and a result limit", async () => {
		setup();
		await userEvent.setup().type(input(), "a&b c");
		await waitFor(() => {
			expect(fetchMock.mock.calls.length).toBeGreaterThan(0);
		});
		const urls = fetchMock.mock.calls.map((c) => c[0]);
		expect(urls.at(-1)).toBe("/_emdash/api/search?q=a%26b%20c&limit=8&locale=en");
	});

	it("shows API results in groups named after their collection", async () => {
		fetchMock.mockResolvedValue(
			apiResponse([
				{
					url: "/posts/zebra",
					collection: "posts",
					title: "Zebra crossing",
				},
				{
					url: "/notes/zed",
					collection: "notes",
					title: "Zed note",
				},
				{
					url: "/lab/zip",
					collection: "mystery",
					title: "Zip thing",
				},
			]),
		);
		setup();
		await userEvent.setup().type(input(), "ze");
		await screen.findByRole("option", { name: "Zebra crossing" });
		expect(
			within(screen.getByRole("group", { name: "Writing" })).getByText("Zebra crossing"),
		).toBeInstanceOf(HTMLElement);
		expect(
			within(screen.getByRole("group", { name: "Notes" })).getByText("Zed note"),
		).toBeInstanceOf(HTMLElement);
		expect(
			within(screen.getByRole("group", { name: "Content" })).getByText("Zip thing"),
		).toBeInstanceOf(HTMLElement);
	});

	it("lists a page once when the API returns a URL the menu already has", async () => {
		fetchMock.mockResolvedValue(
			apiResponse([
				{ url: "/posts", collection: "pages", title: "Writing" },
				{ url: "/posts/a", collection: "posts", title: "Writing A" },
				{ url: "/posts/a", collection: "posts", title: "Writing A again" },
			]),
		);
		setup();
		await userEvent.setup().type(input(), "wr");
		await waitFor(() => {
			expect(optionLabels()).toContain("Writing A");
		});
		expect(optionLabels().filter((label) => label === "Writing")).toHaveLength(1);
		expect(optionLabels().filter((label) => label.startsWith("Writing A"))).toHaveLength(1);
	});

	it("lists a note, which has no title, by its text and opens it on the notes page", async () => {
		const hit = {
			url: "/notes/ship-small",
			collection: "notes",
			slug: "ship-small",
			title: null,
			snippet: "The version you <mark>ship</mark> embarrasses you, and that&#39;s fine.",
		};
		// Every key press asks again, and a Response can be read once.
		fetchMock.mockImplementation((url) =>
			Promise.resolve(apiResponse(url.includes("q=ship") ? [hit] : [])),
		);
		setup();
		await userEvent.setup().type(input(), "ship");
		const note = await screen.findByRole("option", {
			name: "The version you ship embarrasses you, and that's fine.",
		});
		// Typing on filters the previous results by label, which must be there.
		await userEvent.setup().type(input(), " e");
		await userEvent.setup().click(note);
		expect(assign).toHaveBeenCalledExactlyOnceWith("/notes#ship-small");
	});

	it("survives a hit with neither title nor text", async () => {
		const hit = { url: "/posts/draft", collection: "posts", title: null };
		fetchMock.mockImplementation((url) =>
			Promise.resolve(apiResponse(url.includes("q=draft") ? [hit] : [])),
		);
		setup();
		await userEvent.setup().type(input(), "draft");
		await expect(screen.findByRole("option", { name: "Untitled" })).resolves.toBeInstanceOf(
			HTMLElement,
		);
	});

	it("starts with what was typed before it loaded", async () => {
		setup({ takeTyped: () => "dark" });
		await waitFor(() => {
			expect(optionLabels()).toStrictEqual(["Theme: Dark"]);
		});
		expect(input()).toHaveProperty("value", "dark");
	});

	it("drops search hits that are not site paths", async () => {
		const script = ["java", "script:"].join("");
		fetchMock.mockResolvedValue(
			apiResponse([
				{ url: `${script}alert(1)`, collection: "posts", title: "Zeta script" },
				{ url: "https://evil.test/", collection: "posts", title: "Zeta elsewhere" },
				{ url: "//evil.test/", collection: "posts", title: "Zeta protocol-relative" },
				{ url: "/posts/zeta", collection: "posts", title: "Zeta honest" },
			]),
		);
		setup();
		await userEvent.setup().type(input(), "ze");
		await screen.findByRole("option", { name: "Zeta honest" });
		expect(optionLabels()).toStrictEqual(["Zeta honest"]);
	});

	it("keeps local matches when the API responds with an error status", async () => {
		fetchMock.mockResolvedValue(new Response("nope", { status: 500 }));
		setup();
		await userEvent.setup().type(input(), "arch");
		await waitFor(() => {
			expect(fetchMock.mock.calls.length).toBeGreaterThan(0);
		});
		await waitFor(() => {
			expect(optionLabels()).toStrictEqual(["Archive"]);
		});
	});

	it("shows the empty state when nothing matches anywhere", async () => {
		setup();
		await userEvent.setup().type(input(), "qqqzzz");
		await screen.findByText("Nothing found");
		expect(screen.queryAllByRole("option")).toStrictEqual([]);
	});
});

describe("commandMenu selection", () => {
	it("applies a theme command and closes the palette", async () => {
		const { onModeChange, onOpenChange } = setup();
		await userEvent.setup().click(await screen.findByRole("option", { name: "Theme: Dark" }));
		expect(onModeChange).toHaveBeenCalledExactlyOnceWith("dark");
		expect(onOpenChange).toHaveBeenCalledWith(false);
		expect(assign).not.toHaveBeenCalled();
	});

	it("navigates to a page and closes the palette", async () => {
		const { onModeChange, onOpenChange } = setup();
		await userEvent.setup().click(await screen.findByRole("option", { name: "Writing" }));
		expect(assign).toHaveBeenCalledExactlyOnceWith("/posts");
		expect(onOpenChange).toHaveBeenCalledWith(false);
		expect(onModeChange).not.toHaveBeenCalled();
	});

	it("follows an absolute http(s) menu link", async () => {
		setup({ menu: [{ label: "Elsewhere", url: "https://example.org/" }] });
		await userEvent.setup().click(await screen.findByRole("option", { name: "Elsewhere" }));
		expect(assign).toHaveBeenCalledExactlyOnceWith("https://example.org/");
	});

	it("never follows a script URL, even from a menu item", async () => {
		const script = ["java", "script:"].join("");
		const { onOpenChange } = setup({ menu: [{ label: "Hostile", url: `${script}alert(1)` }] });
		await userEvent.setup().click(await screen.findByRole("option", { name: "Hostile" }));
		expect(onOpenChange).toHaveBeenCalledWith(false);
		expect(assign).not.toHaveBeenCalled();
	});

	it("moves the highlight down one row per ArrowDown", async () => {
		setup();
		const user = userEvent.setup();
		await screen.findByRole("option", { name: "Writing" });
		await user.type(input(), "{ArrowDown}{ArrowDown}{Enter}");
		await waitFor(() => {
			expect(assign).toHaveBeenCalledExactlyOnceWith("/posts");
		});
	});

	it("runs a filtered theme command with Enter", async () => {
		const { onModeChange } = setup();
		const user = userEvent.setup();
		await user.type(input(), "theme: dark");
		await waitFor(() => {
			expect(optionLabels()).toStrictEqual(["Theme: Dark"]);
		});
		await user.type(input(), "{ArrowDown}{Enter}");
		await waitFor(() => {
			expect(onModeChange).toHaveBeenCalledWith("dark");
		});
	});
});
