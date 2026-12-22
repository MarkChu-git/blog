import { Text } from "@astryxdesign/core/Text";

import { DEFAULT_LOCALE, type Locale } from "../../i18n/locale";
import { pageStrings } from "../../i18n/page";
import { Container, PageHeader } from "../Container";
import { ProjectCards, type ProjectCardProps } from "./ProjectCard";

/** /projects: the portfolio index. */
export function ProjectGrid({
	locale = DEFAULT_LOCALE,
	projects,
}: {
	locale?: Locale;
	projects: ProjectCardProps[];
}) {
	const t = pageStrings[locale].projects;
	return (
		<Container>
			<PageHeader title={t.title} description={t.description} />
			{projects.length === 0 ? (
				<Text color="secondary">{t.empty}</Text>
			) : (
				<ProjectCards locale={locale} projects={projects} />
			)}
		</Container>
	);
}
