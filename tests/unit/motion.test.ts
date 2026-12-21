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

describe("shared-element names", () => {
	it("derives a valid custom-ident from a post slug", () => {
		expect(postTitleName("hello-world")).toBe("post-title-hello-world");
		expect(postTitleName("a b/c.d")).toBe("post-title-a_b_c_d");
	});

	it("extracts slugs from hrefs", () => {
		expect(postSlugFromHref("/posts/my-post")).toBe("my-post");
		expect(postSlugFromHref("/posts/my-post?x=1#top")).toBe("my-post");
		expect(postSlugFromHref("/notes/x")).toBeNull();
		expect(postSlugFromHref(void 0)).toBeNull();
		expect(projectSlugFromHref("/projects/dotfiles")).toBe("dotfiles");
		expect(projectSlugFromHref("/posts/dotfiles")).toBeNull();
	});

	it("decodes percent-encoded slugs and tolerates bad encoding", () => {
		expect(postSlugFromHref("/posts/caf%C3%A9")).toBe("café");
		expect(postSlugFromHref("/posts/%E0%A4%A")).toBe("%E0%A4%A");
	});

	it("gives the card and the detail page the same name", () => {
		const slug = "emdash-blog-template";
		expect(projectTitleStyle(slug)?.viewTransitionName).toBe("project-title-emdash-blog-template");
		expect(projectMediaStyle(slug)?.viewTransitionName).toBe("project-media-emdash-blog-template");
		expect(postTitleStyle(slug)?.viewTransitionName).toBe(postTitleName(slug));
	});

	it("opts out when there is no slug", () => {
		expect(postTitleStyle(null)).toBeUndefined();
		expect(projectTitleStyle(null)).toBeUndefined();
		expect(projectMediaStyle(null)).toBeUndefined();
	});
});

describe("enter", () => {
	it("sets the stagger index as a CSS variable", () => {
		expect((enter(3) as Record<string, unknown>)["--i"]).toBe(3);
	});
});
