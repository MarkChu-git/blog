import * as fc from "fast-check";
import { describe, expect, it } from "vite-plus/test";

import { enter, postSlugFromHref, postTitleName, projectSlugFromHref } from "../../src/ui/motion";

// Real-world slugs, but also anything a CMS editor could type: unicode, spaces, punctuation.
const slug = fc.string({ unit: "grapheme", minLength: 1, maxLength: 40 });
const asciiSlug = fc.stringMatching(/^[A-Za-z0-9_-]{1,40}$/u);

describe("slug <-> href round trips", () => {
	it("postSlugFromHref inverts encodeURIComponent for any slug", async () => {
		await fc.assert(
			fc.property(slug, (s) => {
				expect(postSlugFromHref(`/posts/${encodeURIComponent(s)}`)).toBe(s);
			}),
		);
	});

	it("projectSlugFromHref inverts encodeURIComponent for any slug", async () => {
		await fc.assert(
			fc.property(slug, (s) => {
				expect(projectSlugFromHref(`/projects/${encodeURIComponent(s)}`)).toBe(s);
			}),
		);
	});

	it("a query string or fragment never leaks into the slug", async () => {
		await fc.assert(
			fc.property(asciiSlug, fc.stringMatching(/^[a-z0-9=&]{0,12}$/u), (s, rest) => {
				expect(postSlugFromHref(`/posts/${s}?${rest}`)).toBe(s);
				expect(postSlugFromHref(`/posts/${s}#${rest}`)).toBe(s);
				expect(projectSlugFromHref(`/projects/${s}?${rest}`)).toBe(s);
			}),
		);
	});

	it("post and project hrefs never parse as each other", async () => {
		await fc.assert(
			fc.property(asciiSlug, (s) => {
				expect(postSlugFromHref(`/projects/${s}`)).toBeNull();
				expect(projectSlugFromHref(`/posts/${s}`)).toBeNull();
			}),
		);
	});

	it("never throws, even on malformed percent-encoding", async () => {
		await fc.assert(
			fc.property(fc.string({ maxLength: 40 }), (tail) => {
				expect(() => postSlugFromHref(`/posts/${tail}`)).not.toThrow();
				expect(() => projectSlugFromHref(`/projects/${tail}`)).not.toThrow();
			}),
		);
	});
});

describe("view-transition names", () => {
	it("postTitleName is always a valid <custom-ident> body", async () => {
		await fc.assert(
			fc.property(slug, (s) => {
				const name = postTitleName(s);
				expect(name.startsWith("post-title-")).toBe(true);
				expect(name.slice("post-title-".length)).toMatch(/^[A-Za-z0-9_-]*$/u);
			}),
		);
	});
});

describe("enter()", () => {
	it("exposes exactly the stagger index as --i", async () => {
		await fc.assert(
			fc.property(fc.integer({ min: 0, max: 1000 }), (i) => {
				const style = enter(i) as Record<string, unknown>;
				expect(Object.keys(style)).toStrictEqual(["--i"]);
				expect(style["--i"]).toBe(i);
			}),
		);
	});
});
