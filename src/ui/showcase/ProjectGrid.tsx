import { Text } from "@astryxdesign/core/Text";

import { Container, PageHeader } from "../Container";
import { ProjectCards, type ProjectCardProps } from "./ProjectCard";

/** /projects: the portfolio index. */
export function ProjectGrid({ projects }: { projects: ProjectCardProps[] }) {
	return (
		<Container>
			<PageHeader
				title="Projects"
				description="Things I've built or am building. Some are useful, all taught me something."
			/>
			{projects.length === 0 ? (
				<Text color="secondary">No projects yet.</Text>
			) : (
				<ProjectCards projects={projects} />
			)}
		</Container>
	);
}
