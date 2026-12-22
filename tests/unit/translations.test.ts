import type { TaxonomyTerm } from "emdash";
import { describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
	getTranslations: vi.fn<() => Promise<unknown>>(),
	getTaxonomyTerms: vi.fn<() => Promise<unknown>>(),
}));
vi.mock(import("emdash"), () => mocks as never);

import { entryPath, otherEntry, otherTerm } from "../../src/utils/translations";

const term = (id: string, slug: string, translationGroup?: string, children: unknown[] = []) =>
	({ id, slug, name: "tag", label: slug, translationGroup, children }) as unknown as TaxonomyTerm;

describe("entryPath", () => {
	it("uses the slug, or the id of an entry without one", () => {
		expect(entryPath("en", "posts", { data: { id: "1", slug: "a" } })).toBe("/posts/a");
		expect(entryPath("zh", "docs", { data: { id: "1", slug: null } })).toBe("/zh/docs/1");
	});
});

describe("otherEntry", () => {
	it("leads to a published translation", async () => {
		mocks.getTranslations.mockResolvedValue({
			translations: [
				{ locale: "en", status: "published", slug: "a" },
				{ locale: "zh", status: "published", slug: "jia" },
			],
		});
		await expect(otherEntry("en", "posts", "1")).resolves.toStrictEqual({
			href: "/zh/posts/jia",
			isTranslation: true,
		});
		await expect(otherEntry("zh", "posts", "2")).resolves.toStrictEqual({
			href: "/posts/a",
			isTranslation: true,
		});
	});

	it("leads to the list when there is none, or only a draft", async () => {
		mocks.getTranslations.mockResolvedValue({
			translations: [{ locale: "zh", status: "draft", slug: "jia" }],
		});
		await expect(otherEntry("en", "projects", "1")).resolves.toStrictEqual({
			href: "/zh/projects",
			isTranslation: false,
		});
		await expect(otherEntry("en", "pages", "1")).resolves.toStrictEqual({
			href: "/zh",
			isTranslation: false,
		});
	});
});

describe("otherTerm", () => {
	it("finds the same term by its translation group, children included", async () => {
		mocks.getTaxonomyTerms.mockResolvedValue([
			term("9", "qi-ta", "other", [term("2", "sheji", "group")]),
		]);
		await expect(otherTerm("en", term("1", "design", "group"))).resolves.toStrictEqual({
			href: "/zh/tag/sheji",
			isTranslation: true,
		});
	});

	it("falls back to all posts", async () => {
		mocks.getTaxonomyTerms.mockResolvedValue([]);
		await expect(otherTerm("zh", term("1", "design"))).resolves.toStrictEqual({
			href: "/posts",
			isTranslation: false,
		});
	});
});
