import { describe, expect, it } from "vite-plus/test";

import {
	enter,
	postSlugFromHref,
	postTitleName,
	postTitleStyle,
	projectMediaStyle,
	projectSlugFromHref,
	projectTitleStyle,
} from "../../src/ui/motion";

describe("postTitleName: valid custom-idents", () => {
	it("keeps safe characters and replaces every other code point with an underscore", () => {
		const cases: [string, string][] = [
			["hello-world", "post-title-hello-world"],
			["snake_case_ok", "post-title-snake_case_ok"],
			["UPPER-123", "post-title-UPPER-123"],
			["", "post-title-"],
			["a.b", "post-title-a_b"],
			["a/b", "post-title-a_b"],
			["a b", "post-title-a_b"],
			["a%20b", "post-title-a_20b"],
			["café", "post-title-caf_"],
			["日本語", "post-title-___"],
			["🎉", "post-title-_"],
			["a:b;c{d}", "post-title-a_b_c_d_"],
			["--", "post-title---"],
		];
		for (const [slug, expected] of cases) {
			expect(postTitleName(slug), `[${JSON.stringify(slug)}]`).toBe(expected);
		}
	});

	it("only ever emits identifier-safe characters", () => {
		const nasty = ["a b", "x;y", 'q"q', "<>&", "\n\t", String.raw`a\b`, "(){}[]", "😀😀", "ñandú"];
		for (const slug of nasty) {
			expect(postTitleName(slug), `[${slug}]`).toMatch(/^post-title-[A-Za-z0-9_-]*$/u);
		}
	});

	it("is stable and gives different slugs different names", () => {
		expect(postTitleName("one")).toBe(postTitleName("one"));
		expect(postTitleName("one")).not.toBe(postTitleName("two"));
	});
});

describe("postSlugFromHref / projectSlugFromHref", () => {
	it("reads and decodes the post slug", () => {
		const cases: [string, string][] = [
			["/posts/my-post", "my-post"],
			["/posts/my-post/", "my-post"],
			["/posts/my-post/extra", "my-post"],
			["/posts/my-post?x=1", "my-post"],
			["/posts/my-post#top", "my-post"],
			["/posts/a+b", "a+b"],
			["/posts/a%2Fb", "a/b"],
			["/posts/%E6%97%A5%E6%9C%AC", "日本"],
			["/posts/%", "%"],
			["/posts/%ZZ", "%ZZ"],
		];
		for (const [href, expected] of cases) {
			expect(postSlugFromHref(href), `[${href}]`).toBe(expected);
		}
	});

	it("rejects anything that is not a /posts/<slug> path", () => {
		const hrefs = [
			undefined,
			"",
			"/",
			"/posts",
			"/posts/",
			"/posts/?x=1",
			"/posts/#top",
			"posts/my-post",
			"/Posts/my-post",
			"/post/my-post",
			"/notes/my-post",
			"https://example.com/posts/my-post",
			"//example.com/posts/my-post",
			"/blog/posts/my-post",
		];
		for (const href of hrefs) {
			expect(postSlugFromHref(href), `[${String(href)}]`).toBeNull();
		}
	});

	it("reads and decodes the project slug", () => {
		const cases: [string, string][] = [
			["/projects/dotfiles", "dotfiles"],
			["/projects/dotfiles?tab=1", "dotfiles"],
			["/projects/caf%C3%A9", "café"],
			["/projects/%E0%A4%A", "%E0%A4%A"],
		];
		for (const [href, expected] of cases) {
			expect(projectSlugFromHref(href), `[${href}]`).toBe(expected);
		}
	});

	it("rejects anything that is not a /projects/<slug> path", () => {
		const hrefs = [
			undefined,
			"",
			"/projects",
			"/projects/",
			"/projects-old/x",
			"/posts/dotfiles",
			"https://example.com/projects/dotfiles",
		];
		for (const href of hrefs) {
			expect(projectSlugFromHref(href), `[${String(href)}]`).toBeNull();
		}
	});
});

describe("view-transition styles", () => {
	it("shrink-wraps the post title so the morph follows the text", () => {
		expect(postTitleStyle("a")).toStrictEqual({
			viewTransitionName: "post-title-a",
			inlineSize: "fit-content",
			maxInlineSize: "100%",
		});
	});

	it("shrink-wraps the project title but not the media box", () => {
		expect(projectTitleStyle("p")).toStrictEqual({
			viewTransitionName: "project-title-p",
			inlineSize: "fit-content",
			maxInlineSize: "100%",
		});
		expect(projectMediaStyle("p")).toStrictEqual({
			viewTransitionName: "project-media-p",
			viewTransitionClass: "cover",
		});
	});

	it("sanitises project slugs the same way as post slugs", () => {
		expect(projectTitleStyle("a b.c")?.viewTransitionName).toBe("project-title-a_b_c");
		expect(projectMediaStyle("日本")?.viewTransitionName).toBe("project-media-__");
	});

	it("opts out for an empty slug as well as null", () => {
		expect(postTitleStyle("")).toBeUndefined();
		expect(projectTitleStyle("")).toBeUndefined();
		expect(projectMediaStyle("")).toBeUndefined();
	});

	it("round-trips an href to the same name on the card and the detail page", () => {
		const href = "/posts/Caf%C3%A9-Culture";
		const fromList = postTitleStyle(postSlugFromHref(href));
		const fromDetail = postTitleStyle("Café-Culture");
		expect(fromList?.viewTransitionName).toBe(fromDetail?.viewTransitionName);
	});
});

describe("enter", () => {
	it("stores the index as the --i custom property", () => {
		for (const index of [0, 1, 12, -1, 0.5]) {
			expect(enter(index), `[${String(index)}]`).toStrictEqual({ "--i": index });
		}
	});

	it("returns a fresh object each call", () => {
		expect(enter(1)).not.toBe(enter(1));
	});
});
