import type { CSSProperties } from "react";

/**
 * Shared-element name for a post title. The same name on the list row and on
 * the article h1 makes the browser morph one into the other during navigation
 * (cross-document view transitions, see global.css). Must be a valid
 * <custom-ident> and identical on both pages, so it is derived from the slug.
 */
export function postTitleName(slug: string): string {
	return `post-title-${slug.replace(/[^a-zA-Z0-9_-]/g, "_")}`;
}

/** Slug of a /posts/<slug> href, or null for anything else. */
export function postSlugFromHref(href: string | undefined): string | null {
	const m = href?.match(/^\/posts\/([^/?#]+)/);
	if (!m) return null;
	try {
		return decodeURIComponent(m[1]);
	} catch {
		return m[1];
	}
}

/** Style that opts a post title into the shared-element transition. */
export function postTitleStyle(slug: string | null): CSSProperties | undefined {
	if (!slug) return undefined;
	return {
		viewTransitionName: postTitleName(slug),
		// Shrink-wrap so the morph follows the text, not the column.
		inlineSize: "fit-content",
		maxInlineSize: "100%",
	};
}

/** Stagger index for the load-in sequence: <div data-enter style={enter(2)}>. */
export function enter(index: number): CSSProperties {
	return { ["--i" as string]: index } as CSSProperties;
}
