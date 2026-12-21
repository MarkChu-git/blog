import { Text } from "@astryxdesign/core/Text";
import { colorVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import { Container, PageHeader } from "../Container";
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
		letterSpacing: "-0.017em",
		color: colorVars["--color-text-primary"],
	},
});

/** /docs: every doc, grouped by section. */
export function DocsIndex({ groups, isEmpty }: { groups: DocGroup[]; isEmpty: boolean }) {
	return (
		<Container>
			<PageHeader
				title="Docs"
				description="Guides and reference material. Longer-lived than posts, kept up to date as things change."
			/>
			{isEmpty ? (
				<Text color="secondary">No docs yet.</Text>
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
