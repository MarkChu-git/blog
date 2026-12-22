import type { CSSProperties } from "react";

import { splitLocale } from "../i18n/locale";

/** A slug as part of a <custom-ident>. */
const safe = (slug: string) => slug.replaceAll(/[^a-zA-Z0-9_-]/gu, "_");

/**
 * Shared-element name for a post title. The same name on the list row and on the article h1 makes
 * the browser morph one into the other during navigation (cross-document view transitions, see
 * global.css). Must be a valid <custom-ident> and identical on both pages, so it is derived from
 * the slug.
 */
export function postTitleName(slug: string): string {
	return `post-title-${safe(slug)}`;
}

/** Slug of a /posts/<slug> href in any language, or null for anything else. */
export function postSlugFromHref(href: string | undefined): string | null {
	const m = /^\/posts\/([^/?#]+)/u.exec(splitLocale(href ?? "").path);
	if (!m) {
		return null;
	}
	try {
		return decodeURIComponent(m[1]);
	} catch {
		return m[1];
	}
}

/** Style that opts a post title into the shared-element transition. */
export function postTitleStyle(slug: string | null): CSSProperties | undefined {
	if (!slug) {
		return undefined;
	}
	return {
		viewTransitionName: postTitleName(slug),
		// Shrink-wrap so the morph follows the text, not the column.
		inlineSize: "fit-content",
		maxInlineSize: "100%",
	};
}

/** Post cover: a row's thumbnail grows into the article's picture. */
export function postCoverStyle(slug: string | null): CSSProperties | undefined {
	if (!slug) {
		return undefined;
	}
	return { viewTransitionName: `post-cover-${safe(slug)}`, viewTransitionClass: "cover" };
}

/** Series cover: the picture on the card grows into the one on the page of the series. */
export function seriesCoverStyle(slug: string): CSSProperties {
	return { viewTransitionName: `series-cover-${safe(slug)}`, viewTransitionClass: "cover" };
}

/** Stagger index for the load-in sequence: <div data-enter style={enter(2)}>. */
export function enter(index: number): CSSProperties {
	return { ["--i" as string]: index };
}

/** Slug of a /projects/<slug> href in any language, or null for anything else. */
export function projectSlugFromHref(href: string | undefined): string | null {
	const m = /^\/projects\/([^/?#]+)/u.exec(splitLocale(href ?? "").path);
	if (!m) {
		return null;
	}
	try {
		return decodeURIComponent(m[1]);
	} catch {
		return m[1];
	}
}

/** Project title: morphs between the card title and the detail h1. */
export function projectTitleStyle(slug: string | null): CSSProperties | undefined {
	if (!slug) {
		return undefined;
	}
	return {
		viewTransitionName: `project-title-${safe(slug)}`,
		inlineSize: "fit-content",
		maxInlineSize: "100%",
	};
}

/** Project cover: the card's picture expands into the one on the project's page. */
export function projectMediaStyle(slug: string | null): CSSProperties | undefined {
	if (!slug) {
		return undefined;
	}
	return { viewTransitionName: `project-media-${safe(slug)}`, viewTransitionClass: "cover" };
}
