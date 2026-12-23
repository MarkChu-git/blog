import { useRouterState } from "@tanstack/react-router";

import { splitLocale, type Locale } from "../../../src/i18n/locale";
import { pageStrings } from "../../../src/i18n/page";
import { siteConfig } from "../../../src/site.config";
import { NotFound } from "../../../src/ui/lists/NotFound";
import { Site, type SiteProps } from "./Site";

/** The 404 of the site. The masthead's words come with the error; without them it does without. */
export function NotFoundPage({ data }: { data?: unknown }) {
	const { locale } = splitLocale(useRouterState({ select: (s) => s.location.pathname }));
	const frame = (data as SiteProps["frame"] | undefined) ?? emptyFrame(locale);
	return (
		<Site frame={frame} path="/" title={pageStrings[frame.locale].notFound.title} hidden>
			<NotFound locale={frame.locale} />
		</Site>
	);
}

const emptyFrame = (locale: Locale): SiteProps["frame"] => ({
	locale,
	siteTitle: siteConfig.fallbackTitle,
	menu: [],
});
