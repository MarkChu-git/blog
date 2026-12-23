import { withPayloadRoot } from "@payloadcms/tanstack-start/client";
import { createRootRoute, useRouter, useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { HTML_LANG, splitLocale } from "../../../src/i18n/locale";
import { catTheme } from "../../../src/ui/theme/cat";

import siteStyles from "../site/site.css?url";
import chineseFont from "@fontsource-variable/noto-sans-sc/wght.css?url";

/** Applies a chosen theme before the first paint (as in `Base.astro`). */
const THEME =
	"{const m=/(?:^|;\\s*)theme=(light|dark)(?=;|$)/u.exec(document.cookie);if(m)document.documentElement.dataset.theme=m[1]}";

/** Hovering or pressing a link starts loading its page. */
const RULES = JSON.stringify({
	prerender: [
		{
			where: { and: [{ href_matches: "/*" }, { not: { href_matches: ["/admin*", "/api/*"] } }] },
			eagerness: "moderate",
		},
	],
});

/**
 * The document of the site's pages. It leaves out TanStack's `HeadContent` and `Scripts` on
 * purpose: they would load React and hydrate a page that has nothing to hydrate. The admin has its
 * own document (`withPayloadRoot`).
 */
function SiteDocument({ children }: { children: ReactNode }) {
	const { locale } = splitLocale(useRouterState({ select: (s) => s.location.pathname }));
	// The rules that say which piece of the Chinese font has which characters are long: only a page
	// with Chinese on it asks for them.
	const hasChinese = useRouterState({
		select: (s) => /\p{Script=Han}/u.test(JSON.stringify(s.matches.map((m) => m.loaderData))),
	});
	const entry = useRouter().ssr?.manifest?.routes.__root__?.scripts?.at(-1)?.attrs?.src;
	return (
		<html lang={HTML_LANG[locale]} data-site="" data-astryx-theme={catTheme.name}>
			<head>
				<meta charSet="utf-8" />
				<meta name="viewport" content="width=device-width, initial-scale=1.0" />
				<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />
				<link rel="icon" href="/favicon.png" type="image/png" sizes="192x192" />
				<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
				{locale === "zh" || hasChinese ? <link rel="stylesheet" href={chineseFont} /> : null}
				<link rel="stylesheet" href={siteStyles} />
				{import.meta.env.DEV ? <link rel="stylesheet" href="/virtual:stylex.css" /> : null}
				{/* nosemgrep: site.no-dangerously-set-inner-html -- a constant of this file */}
				<script type="speculationrules" dangerouslySetInnerHTML={{ __html: RULES }} />
				{/* nosemgrep: site.no-dangerously-set-inner-html -- a constant of this file */}
				<script dangerouslySetInnerHTML={{ __html: THEME }} />
			</head>
			<body>
				{children}
				{typeof entry === "string" ? <script type="module" src={entry} /> : null}
			</body>
		</html>
	);
}

export const Route = createRootRoute({ shellComponent: withPayloadRoot(SiteDocument) });
