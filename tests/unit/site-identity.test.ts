import { describe, expect, it } from "vite-plus/test";

import { documentTitle, resolveBlogSiteIdentity } from "../../src/utils/site-identity";

const logo = { mediaId: "m1", url: "/logo.png", alt: "Logo" };

describe("resolveBlogSiteIdentity", () => {
	it("falls back to the template defaults when settings are missing", () => {
		expect(resolveBlogSiteIdentity()).toStrictEqual({
			siteTitle: "Mark’s Blog",
			siteTagline: "Thoughts, stories, and ideas.",
			siteLogo: null,
		});
	});

	it("falls back to the defaults for an empty settings object", () => {
		expect(resolveBlogSiteIdentity({})).toStrictEqual(resolveBlogSiteIdentity());
	});

	it("uses the configured title and tagline", () => {
		const out = resolveBlogSiteIdentity({ title: "Ink", tagline: "Slow writing" });
		expect(out.siteTitle).toBe("Ink");
		expect(out.siteTagline).toBe("Slow writing");
	});

	it("falls back per field, not all-or-nothing", () => {
		expect(resolveBlogSiteIdentity({ title: "Ink" }).siteTagline).toBe(
			"Thoughts, stories, and ideas.",
		);
		expect(resolveBlogSiteIdentity({ tagline: "Slow writing" }).siteTitle).toBe("Mark’s Blog");
	});

	it("keeps an explicitly empty title (nullish coalescing, not falsy)", () => {
		expect(resolveBlogSiteIdentity({ title: "" }).siteTitle).toBe("");
		expect(resolveBlogSiteIdentity({ tagline: "" }).siteTagline).toBe("");
	});

	it("passes unicode through untouched", () => {
		expect(resolveBlogSiteIdentity({ title: "博客 ✍️" }).siteTitle).toBe("博客 ✍️");
	});

	it("has one name in both languages, and a tagline of its own in Chinese", () => {
		const out = resolveBlogSiteIdentity({ title: "Ink", tagline: "Slow writing" }, "zh");
		expect(out.siteTitle).toBe("Ink");
		expect(out.siteTagline).toMatch(/\p{Script=Han}/u);
	});

	it("returns the logo only when it has a URL", () => {
		expect(resolveBlogSiteIdentity({ logo }).siteLogo).toBe(logo);
		expect(resolveBlogSiteIdentity({ logo: { mediaId: "m1" } }).siteLogo).toBeNull();
		expect(resolveBlogSiteIdentity({ logo: { mediaId: "m1", url: "" } }).siteLogo).toBeNull();
	});

	it("does not treat the favicon as the logo", () => {
		expect(resolveBlogSiteIdentity({ favicon: logo }).siteLogo).toBeNull();
	});

	it("does not expose the favicon in the result", () => {
		expect(Object.keys(resolveBlogSiteIdentity({ favicon: logo })).toSorted()).toStrictEqual([
			"siteLogo",
			"siteTagline",
			"siteTitle",
		]);
	});
});

describe("documentTitle", () => {
	it("adds the site once", () => {
		expect(documentTitle("Writing", "Mark")).toBe("Writing — Mark");
		expect(documentTitle("Mark", "Mark")).toBe("Mark");
		expect(documentTitle("On Tools | Mark", "Mark")).toBe("On Tools | Mark");
	});

	it("is not fooled by a title that contains the site's name", () => {
		expect(documentTitle("Markdown tips", "Mark")).toBe("Markdown tips — Mark");
		expect(documentTitle("Hallmark", "mark")).toBe("Hallmark — mark");
		expect(documentTitle("Question Mark", "Mark")).toBe("Question Mark — Mark");
	});
});
