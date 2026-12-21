import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { colorVars, radiusVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Fragment } from "react";

import { Container, PageHeader, Split } from "../Container";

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
	/** Emdash FTS snippet: escaped text with matches wrapped in <mark>. */
	snippet?: string | null;
}

const ENTITIES: Record<string, string> = {
	"&amp;": "&",
	"&lt;": "<",
	"&gt;": ">",
	"&quot;": '"',
	"&#39;": "'",
	"&#x27;": "'",
};
const decode = (s: string) =>
	s.replaceAll(/&(?:amp|lt|gt|quot|#39|#x27);/gu, (m) => ENTITIES[m] ?? m);

/** Render an FTS snippet without innerHTML: even segments plain, odd segments marked. */
function Snippet({ html }: { html: string }) {
	const parts = html.split(/<\/?mark>/u);
	return (
		<Text color="secondary" textWrap="pretty">
			{parts.map((part, i) => (
				// oxlint-disable-next-line react/no-array-index-key -- positional segments of one string, never reordered
				<Fragment key={i}>
					{i % 2 === 1 ? <mark {...stylex.props(styles.mark)}>{decode(part)}</mark> : decode(part)}
				</Fragment>
			))}
		</Text>
	);
}

/** Server-rendered search: a plain GET form, results from the FTS index. */
export function SearchPage({ query, results }: { query: string; results: SearchHit[] }) {
	return (
		<Container>
			<PageHeader title="Search" />
			<Split>
				<form method="get" action="/search" role="search" {...stylex.props(styles.form)}>
					<TextInput
						type="search"
						label="Search posts"
						isLabelHidden
						htmlName="q"
						value={query}
						placeholder="Search posts..."
						startIcon="search"
						hasAutoFocus
						containerXstyle={styles.field}
					/>
					<div {...stylex.props(styles.action)}>
						<Button type="submit" label="Search" variant="primary" />
					</div>
				</form>

				{query ? (
					<Text color="secondary" display="block" xstyle={styles.summary}>
						{results.length === 0
							? `No results for "${query}"`
							: `${results.length} result${results.length === 1 ? "" : "s"} for "${query}"`}
					</Text>
				) : (
					<Text color="secondary">Enter a search term to find posts.</Text>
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
			</Split>
		</Container>
	);
}
