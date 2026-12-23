/**
 * The pages' way to the content. A loader is part of the browser's code too, so what it calls is
 * imported on the server, inside the handler.
 */
import { notFound, redirect } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";

import type { Locale } from "../../../src/i18n/locale";

interface Entry {
	locale: Locale;
	slug: string;
	isPreview: boolean;
}

/** These can be called from outside with anything, so what comes in is made to fit, not believed. */
const locale = (data: unknown): Locale => (data === "zh" ? "zh" : "en");
const entry = (data: Partial<Record<keyof Entry, unknown>> | undefined): Entry => ({
	locale: locale(data?.locale),
	slug: typeof data?.slug === "string" ? data.slug : "",
	isPreview: data?.isPreview === true,
});

/** `strict: false`: the blocks of a text may hold anything, which the types cannot promise to send. */
const options = { method: "GET", strict: false } as const;

/** A 404 with what its page needs: the masthead's words. */
const missing = async (language: Locale) =>
	notFound({ data: await (await import("./content")).frame(language) });

export const loadFrame = createServerFn(options)
	.validator(locale)
	.handler(async ({ data }) => (await import("./content")).frame(data));

export const loadHome = createServerFn(options)
	.validator(locale)
	.handler(async ({ data }) => (await import("./content")).home(data));

export const loadPosts = createServerFn(options)
	.validator(locale)
	.handler(async ({ data }) => (await import("./content")).postList(data));

export const loadNotes = createServerFn(options)
	.validator(locale)
	.handler(async ({ data }) => (await import("./content")).noteList(data));

export const loadSeriesList = createServerFn(options)
	.validator(locale)
	.handler(async ({ data }) => (await import("./content")).seriesList(data));

export const loadSeries = createServerFn(options)
	.validator(entry)
	.handler(async ({ data }) => {
		const page = await (await import("./content")).seriesPage(data.locale, data.slug);
		if (!page) {
			throw await missing(data.locale);
		}
		if ("redirect" in page) {
			throw redirect({ href: page.redirect });
		}
		return page;
	});

export const loadPost = createServerFn(options)
	.validator(entry)
	.handler(async ({ data }) => {
		const page = await (await import("./content")).postPage(data.locale, data.slug, data.isPreview);
		if (!page) {
			throw await missing(data.locale);
		}
		if ("redirect" in page) {
			throw redirect({ href: page.redirect });
		}
		return page;
	});

export const loadPage = createServerFn(options)
	.validator(entry)
	.handler(async ({ data }) => {
		const page = await (
			await import("./content")
		).staticPage(data.locale, data.slug, data.isPreview);
		if (!page) {
			throw await missing(data.locale);
		}
		if ("redirect" in page) {
			throw redirect({ href: page.redirect });
		}
		return page;
	});
