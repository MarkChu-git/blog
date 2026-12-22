import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import { DEFAULT_LOCALE, type Locale } from "../../i18n/locale";
import { pageStrings } from "../../i18n/page";
import { keepNumbers } from "../format";
import { enter, postTitleStyle } from "../motion";
import { hangTitle } from "../optical";
import type { EditAttrs } from "./types";

const styles = stylex.create({
	header: {
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-5"],
	},
	title: { maxWidth: "62rem" },
	excerpt: { maxWidth: "42rem" },
	// The side column already shows these on desktop.
	line: {
		display: { default: "block", "@media (min-width: 1100px)": "none" },
	},
});

export interface ArticleHeaderProps {
	locale?: Locale;
	/** Post slug: ties the h1 to its row on the list pages (shared-element transition). */
	slug?: string;
	title: string;
	excerpt?: string | null;
	date: string | null;
	dateTime: string | null;
	readingTime: number;
	editTitle?: EditAttrs;
	editExcerpt?: EditAttrs;
}

/** The one h1, across the page, the excerpt, and the date line (narrow screens only). */
export function ArticleHeader({
	locale = DEFAULT_LOCALE,
	slug,
	title,
	excerpt,
	date,
	dateTime,
	readingTime,
	editTitle,
	editExcerpt,
}: ArticleHeaderProps) {
	return (
		<header {...stylex.props(styles.header)}>
			<div {...stylex.props(styles.title)}>
				<Heading
					level={1}
					type="display-2"
					textWrap="balance"
					style={{ ...postTitleStyle(slug ?? null), ...hangTitle(title) }}
					{...(editTitle as object)}
				>
					{/* The visual editor writes back what it reads, so it gets the title untouched. */}
					{editTitle && Object.keys(editTitle).length > 0 ? title : keepNumbers(title)}
				</Heading>
			</div>
			{excerpt ? (
				<Text
					as="p"
					type="large"
					weight="normal"
					color="secondary"
					textWrap="pretty"
					data-enter=""
					style={enter(1)}
					xstyle={styles.excerpt}
					{...(editExcerpt as object)}
				>
					{excerpt}
				</Text>
			) : null}
			<div {...stylex.props(styles.line)}>
				<Text color="disabled">
					{date ? <time dateTime={dateTime ?? undefined}>{date}</time> : null}
					{date ? " · " : null}
					{pageStrings[locale].minRead(readingTime)}
				</Text>
			</div>
		</header>
	);
}
