/** Plain data shapes shared by the article components. */

export interface ArticleByline {
	name: string;
	role?: string | null;
	avatarUrl?: string | null;
}

export interface ArticleLink {
	label: string;
	href: string;
}

export interface ArticleSeriesRef extends ArticleLink {
	/** 1-based position of this post in the series. */
	part: number;
	total: number;
}

export interface ArticleMetaData {
	/** Only set for co-written / guest posts. */
	bylines: ArticleByline[];
	/** Formatted publish date. */
	date: string | null;
	/** ISO publish date for the <time> element. */
	dateTime: string | null;
	readingTime: number;
	series: ArticleSeriesRef | null;
	tags: ArticleLink[];
}

/** Spread-able visual editing attributes from `entry.edit.<field>`. */
export type EditAttrs = Record<string, unknown> | undefined;
