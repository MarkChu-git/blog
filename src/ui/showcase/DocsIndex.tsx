import { Divider } from "@astryxdesign/core/Divider";
import { Text } from "@astryxdesign/core/Text";
import { spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import { Container, PageHeader } from "../Container";
import { EntryList } from "../EntryList";
import type { DocGroup } from "./docs-types";

const styles = stylex.create({
	sections: { display: "flex", flexDirection: "column", gap: spacingVars["--spacing-10"] },
	section: { display: "flex", flexDirection: "column", gap: spacingVars["--spacing-3"] },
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
							<Text as="h2" size="sm" weight="medium" color="secondary">
								{group.label}
							</Text>
							<Divider />
							<EntryList entries={group.docs} />
						</section>
					))}
				</div>
			)}
		</Container>
	);
}
