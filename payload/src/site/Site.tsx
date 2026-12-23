import type { ReactNode } from "react";

import {
	DEFAULT_LOCALE,
	localePath,
	LOCALES,
	otherLocale,
	splitLocale,
	type Locale,
} from "../../../src/i18n/locale";
import SiteShell, { type NavItem } from "../../../src/ui/SiteShell";
import { documentTitle } from "../../../src/utils/site-identity";

const ORIGIN = import.meta.env.VITE_SITE_URL ?? "https://blog.markos.cat";

export interface SiteProps {
	frame: { locale: Locale; siteTitle: string; menu: NavItem[] };
	/** This page's address in its own language, without the prefix: `/posts/a-post`. */
	path: string;
	title: string;
	description?: string;
	image?: string;
	type?: "article" | "website";
	/** Not a page to be found: a draft, or none at all. */
	hidden?: boolean;
	publishedTime?: string | null;
	/** Not there in the other language: the switch leads to this instead. */
	instead?: string;
	children?: ReactNode;
}

/** The frame of a page and what its head says. React puts the tags into `<head>` by itself. */
export function Site({
	frame: { locale, siteTitle, menu },
	path,
	title,
	description,
	image,
	type = "website",
	hidden,
	publishedTime,
	instead,
	children,
}: SiteProps) {
	const own = localePath(locale, path);
	const absolute = (to: string) => new URL(to, ORIGIN).href;
	return (
		<>
			<title>{documentTitle(title, siteTitle)}</title>
			{description ? <meta name="description" content={description} /> : null}
			{hidden ? (
				<meta name="robots" content="noindex" />
			) : (
				<link rel="canonical" href={absolute(own)} />
			)}
			<meta name="twitter:card" content={image ? "summary_large_image" : "summary"} />
			{publishedTime ? <meta property="article:published_time" content={publishedTime} /> : null}
			<meta property="og:title" content={title} />
			<meta property="og:type" content={type} />
			<meta property="og:url" content={absolute(own)} />
			<meta property="og:site_name" content={siteTitle} />
			{description ? <meta property="og:description" content={description} /> : null}
			{image ? <meta property="og:image" content={absolute(image)} /> : null}
			{instead || hidden
				? null
				: [...LOCALES, "x-default" as const].map((l) => (
						<link
							key={l}
							rel="alternate"
							hrefLang={l}
							href={absolute(
								localePath(l === "x-default" ? DEFAULT_LOCALE : l, splitLocale(path).path),
							)}
						/>
					))}
			<SiteShell
				locale={locale}
				otherHref={localePath(otherLocale(locale), instead ?? path)}
				siteTitle={siteTitle}
				menu={menu}
				pathname={own}
				isLoggedIn={false}
				year={new Date().getFullYear()}
				credit={{ label: "Built with Payload", href: "https://payloadcms.com" }}
			>
				{children}
			</SiteShell>
		</>
	);
}
