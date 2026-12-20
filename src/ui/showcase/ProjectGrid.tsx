import { Text } from "@astryxdesign/core/Text";
import { spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import { Container, PageHeader } from "../Container";
import { ProjectCard, type ProjectCardProps } from "./ProjectCard";

const styles = stylex.create({
	grid: {
		listStyle: "none",
		margin: 0,
		padding: 0,
		display: "grid",
		gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 320px), 1fr))",
		gap: spacingVars["--spacing-6"],
	},
	cell: { display: "flex", minWidth: 0 },
});

/** /projects: the portfolio index. */
export function ProjectGrid({ projects }: { projects: ProjectCardProps[] }) {
	return (
		<Container width="wide">
			<PageHeader
				title="Projects"
				description="Things I've built or am building. Some are useful, all taught me something."
			/>
			{projects.length === 0 ? (
				<Text color="secondary">No projects yet.</Text>
			) : (
				<ul {...stylex.props(styles.grid)}>
					{projects.map((p) => (
						<li key={p.href} {...stylex.props(styles.cell)}>
							<div style={{ width: "100%" }}>
								<ProjectCard {...p} />
							</div>
						</li>
					))}
				</ul>
			)}
		</Container>
	);
}
