import { Text } from "@astryxdesign/core/Text";
import { colorVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import { DEFAULT_LOCALE, type Locale } from "../../i18n/locale";
import { pageStrings } from "../../i18n/page";
import { Container, PageHeader, type Intro } from "../Container";
import { EntryList } from "../EntryList";
import type { DocGroup } from "./docs-types";

const styles = stylex.create({
	sections: { display: "flex", flexDirection: "column", gap: "4rem" },
	section: { display: "flex", flexDirection: "column", gap: spacingVars["--spacing-4"] },
	label: {
		margin: 0,
		fontSize: "1.1875rem",
		fontWeight: 570,
		lineHeight: 1.35,
		letterSpacing: "calc(var(--tracking) * -0.017em)",
		color: colorVars["--color-text-primary"],
	},
});

/** /docs: every doc, grouped by section. */
export function DocsIndex({
	locale = DEFAULT_LOCALE,
	intro,
	groups,
	isEmpty,
}: {
	locale?: Locale;
	intro: Intro;
	groups: DocGroup[];
	isEmpty: boolean;
}) {
	const t = pageStrings[locale].docs;
	return (
		<Container>
			<PageHeader
				title={intro.title}
				titleEditProps={intro.titleEditProps}
				description={intro.description}
			/>
			{isEmpty ? (
				<Text color="secondary">{t.empty}</Text>
			) : (
				<div {...stylex.props(styles.sections)}>
					{groups.map((group) => (
						<section key={group.label} {...stylex.props(styles.section)}>
							<h2 {...stylex.props(styles.label)}>{group.label}</h2>
							<EntryList entries={group.docs} />
						</section>
					))}
				</div>
			)}
		</Container>
	);
}
