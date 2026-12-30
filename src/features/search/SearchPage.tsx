import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { colorVars, radiusVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Fragment } from "react";

import { DEFAULT_LOCALE, localePath, type Locale } from "../../i18n/locale";
import { pageStrings } from "../../i18n/page";
import { Column, Container, PageHeader } from "../../ui/Container";
import { running } from "../../ui/running";
import { decodeSnippet, MARK_TAG } from "./snippet";

const styles = stylex.create({
	form: {
		display: "flex",
		alignItems: "flex-end",
		gap: spacingVars["--spacing-2"],
		marginBlockEnd: spacingVars["--spacing-8"],
	},
	field: { flexGrow: 1, minWidth: 0 },
	action: { flexShrink: 0 },
	summary: { marginBlockEnd: spacingVars["--spacing-4"] },
	list: {
		listStyle: "none",
		margin: 0,
		padding: 0,
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-1"],
	},
	link: {
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-1"],
		color: "inherit",
		textDecoration: "none",
		paddingBlock: spacingVars["--spacing-4"],
		paddingInline: spacingVars["--spacing-5"],
		marginInline: `calc(-1 * ${spacingVars["--spacing-5"]})`,
		borderRadius: radiusVars["--radius-container"],
		backgroundColor: {
			default: "transparent",
			":hover": colorVars["--color-background-muted"],
			":focus-visible": colorVars["--color-background-muted"],
		},
		transitionProperty: "background-color",
		transitionDuration: "120ms",
	},
	mark: {
		backgroundColor: colorVars["--color-background-muted"],
		color: colorVars["--color-text-accent"],
		borderRadius: radiusVars["--radius-inner"],
		paddingInline: "0.1em",
	},
});

export interface SearchHit {
	href: string;
	title: string;
	/** From src/features/search/search.ts: escaped text with matches wrapped in <mark>. */
	snippet?: string | null;
}

/** Render an FTS snippet without innerHTML: even segments plain, odd segments marked. */
function Snippet({ html }: { html: string }) {
	const parts = html.split(MARK_TAG);
	return (
		<Text color="secondary" style={running}>
			{parts.map((part, i) => (
				// oxlint-disable-next-line react/no-array-index-key -- positional segments of one string, never reordered
				<Fragment key={i}>
					{i % 2 === 1 ? (
						<mark {...stylex.props(styles.mark)}>{decodeSnippet(part)}</mark>
					) : (
						decodeSnippet(part)
					)}
				</Fragment>
			))}
		</Text>
	);
}

/** Server-rendered search: a plain GET form. */
export function SearchPage({
	locale = DEFAULT_LOCALE,
	query,
	results,
}: {
	locale?: Locale;
	query: string;
	results: SearchHit[];
}) {
	const t = pageStrings[locale].search;
	return (
		<Container>
			<PageHeader title={t.title} />
			<Column>
				<form
					method="get"
					action={localePath(locale, "/search")}
					role="search"
					{...stylex.props(styles.form)}
				>
					<TextInput
						type="search"
						label={t.label}
						isLabelHidden
						htmlName="q"
						value={query}
						placeholder={t.placeholder}
						startIcon="search"
						hasAutoFocus
						containerXstyle={styles.field}
					/>
					<div {...stylex.props(styles.action)}>
						<Button type="submit" label={t.button} variant="primary" />
					</div>
				</form>

				{query ? (
					<Text color="secondary" display="block" xstyle={styles.summary}>
						{results.length === 0 ? t.none(query) : t.found(results.length, query)}
					</Text>
				) : (
					<Text color="secondary">{t.start}</Text>
				)}

				{results.length > 0 ? (
					<ol {...stylex.props(styles.list)}>
						{results.map((r) => (
							<li key={r.href}>
								<a href={r.href} {...stylex.props(styles.link)}>
									<Heading level={2} weight="semibold">
										{r.title}
									</Heading>
									{r.snippet ? <Snippet html={r.snippet} /> : null}
								</a>
							</li>
						))}
					</ol>
				) : null}
			</Column>
		</Container>
	);
}
