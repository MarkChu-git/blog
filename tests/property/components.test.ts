// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import * as fc from "fast-check";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { Masthead } from "../../src/ui/Masthead";
import type { ThemeMode } from "../../src/ui/theme-mode";
import { stubMatchMedia } from "../component/helpers";

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

const noop = vi.fn<(mode: ThemeMode) => void>();
const segment = fc.stringMatching(/^[a-z0-9-]{1,8}$/u);

function currentLinks(pathname: string, urls: string[]) {
	const { container } = render(
		createElement(Masthead, {
			siteTitle: "S",
			menu: urls.map((url) => ({ label: url, url })),
			pathname,
			isLoggedIn: false,
			mode: "system",
			onModeChange: noop,
		}),
	);
	const current = [...container.querySelectorAll("nav a[aria-current='page']")].map((a) =>
		a.getAttribute("href"),
	);
	cleanup();
	return current;
}

describe("masthead active link", () => {
	it("marks a section link for the section root and every nested path", async () => {
		stubMatchMedia();
		await fc.assert(
			fc.property(segment, fc.array(segment, { maxLength: 3 }), (section, rest) => {
				const path = ["", section, ...rest].join("/");
				expect(currentLinks(path, ["/", `/${section}`])).toStrictEqual([`/${section}`]);
			}),
			{ numRuns: 40 },
		);
	});

	it("never marks a link whose path only shares a string prefix", async () => {
		stubMatchMedia();
		await fc.assert(
			fc.property(segment, segment, (section, extra) => {
				expect(currentLinks(`/${section}${extra}`, [`/${section}`])).toStrictEqual([]);
			}),
			{ numRuns: 40 },
		);
	});
});
