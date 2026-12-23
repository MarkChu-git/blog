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

const locale = (data: Locale) => data;
const entry = (data: Entry) => data;

/** `strict: false`: the blocks of a text may hold anything, which the types cannot promise to send. */
const options = { method: "GET", strict: false } as const;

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
			throw notFound();
		}
		return page;
	});

export const loadPost = createServerFn(options)
	.validator(entry)
	.handler(async ({ data }) => {
		const page = await (await import("./content")).postPage(data.locale, data.slug, data.isPreview);
		if (!page) {
			throw notFound();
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
			throw notFound();
		}
		if ("redirect" in page) {
			throw redirect({ href: page.redirect });
		}
		return page;
	});
