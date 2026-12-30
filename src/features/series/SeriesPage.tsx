import { Text } from "@astryxdesign/core/Text";
import { radiusVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import { DEFAULT_LOCALE, type Locale } from "../../i18n/locale";
import { pageStrings } from "../../i18n/page";
import { Container, PageHeader } from "../../ui/Container";
import type { CoverImage } from "../../ui/Cover";
import { seriesCoverStyle } from "../../ui/motion";
import { PostIndex, type IndexEntry } from "../posts/PostIndex";

const MEDIUM = "@media (min-width: 800px)";

const styles = stylex.create({
	// Wide and low: the posts begin on the first screen.
	cover: {
		position: "relative",
		overflow: "hidden",
		aspectRatio: { default: "2 / 1", [MEDIUM]: "3 / 1" },
		borderRadius: radiusVars["--radius-container"],
		marginBlockEnd: { default: spacingVars["--spacing-10"], [MEDIUM]: "4rem" },
	},
	picture: { display: "block", width: "100%", height: "100%", objectFit: "cover" },
});

export interface SeriesPageProps {
	locale?: Locale;
	/** Names the cover, so that the one on the card grows into it. */
	slug: string;
	title: string;
	/** What it is about, from the admin. */
	description?: string;
	image?: CoverImage;
	parts: IndexEntry[];
}

/** One series: its picture, if it has one, and its parts in reading order. */
export function SeriesPage({
	locale = DEFAULT_LOCALE,
	slug,
	title,
	description,
	image,
	parts,
}: SeriesPageProps) {
	const t = pageStrings[locale].series;
	return (
		<Container>
			<PageHeader kicker={t.kicker} title={title} description={description} />
			{image ? (
				<div data-keycap style={seriesCoverStyle(slug)} {...stylex.props(styles.cover)}>
					<img
						src={image.src}
						srcSet={image.srcSet}
						sizes={image.srcSet ? "(min-width: 1250px) 1200px, 96vw" : undefined}
						fetchPriority="high"
						alt={image.alt}
						width={image.width}
						height={image.height}
						decoding="async"
						{...stylex.props(styles.picture)}
					/>
				</div>
			) : null}
			{parts.length === 0 ? (
				<Text color="secondary">{t.empty}</Text>
			) : (
				<PostIndex
					locale={locale}
					ordered
					level={2}
					entries={parts.map((p, i) => ({ ...p, mark: t.mark(i + 1) }))}
				/>
			)}
		</Container>
	);
}
