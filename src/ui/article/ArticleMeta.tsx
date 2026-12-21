import { Avatar } from "@astryxdesign/core/Avatar";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { colorVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { TagChips } from "../TagChips";
import type { ArticleMetaData } from "./types";

const styles = stylex.create({
	column: { display: "flex", flexDirection: "column", gap: spacingVars["--spacing-6"] },
	block: { display: "flex", flexDirection: "column", gap: spacingVars["--spacing-0-5"] },
	label: {
		fontSize: "0.8125rem",
		lineHeight: 1.5,
		color: colorVars["--color-text-disabled"],
	},
	tags: { paddingBlockStart: spacingVars["--spacing-1"] },
	bylines: { display: "flex", flexDirection: "column", gap: spacingVars["--spacing-2"] },
	byline: { display: "flex", alignItems: "center", gap: spacingVars["--spacing-2"] },
	bylineText: { display: "flex", flexDirection: "column" },
});

function Block({ label, children }: { label: string; children: ReactNode }) {
	return (
		<div {...stylex.props(styles.block)}>
			<span {...stylex.props(styles.label)}>{label}</span>
			{children}
		</div>
	);
}

/** Left column of the article: credits, date, series, tags. */
export function ArticleMeta({ meta }: { meta: ArticleMetaData }) {
	const { bylines, date, dateTime, readingTime, series, tags } = meta;
	return (
		<div {...stylex.props(styles.column)}>
			{bylines.length > 0 ? (
				<Block label="Written with">
					<div {...stylex.props(styles.bylines)}>
						{bylines.map((b) => (
							<div key={b.name} {...stylex.props(styles.byline)}>
								<Avatar name={b.name} src={b.avatarUrl ?? undefined} size="sm" tooltip={false} />
								<div {...stylex.props(styles.bylineText)}>
									<Text size="sm" weight="medium">
										{b.name}
									</Text>
									{b.role ? (
										<Text size="xsm" color="disabled">
											{b.role}
										</Text>
									) : null}
								</div>
							</div>
						))}
					</div>
				</Block>
			) : null}
			{date ? (
				<Block label="Published">
					<Text color="primary">
						<time dateTime={dateTime ?? undefined}>{date}</time>
					</Text>
				</Block>
			) : null}
			<Block label="Reading time">
				<Text color="primary">{readingTime} min read</Text>
			</Block>
			{series ? (
				<Block label="Series">
					<Link href={series.href} color="primary">
						{series.label}
					</Link>
					<Text size="sm" color="disabled">
						Part {series.part} of {series.total}
					</Text>
				</Block>
			) : null}
			{tags.length > 0 ? (
				<Block label="Tags">
					<div {...stylex.props(styles.tags)}>
						<TagChips items={tags} />
					</div>
				</Block>
			) : null}
		</div>
	);
}
