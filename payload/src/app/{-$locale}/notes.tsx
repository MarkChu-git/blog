import { Text } from "@astryxdesign/core/Text";
import { createFileRoute } from "@tanstack/react-router";

import { pageStrings } from "../../../../src/i18n/page";
import { Container, PageHeader } from "../../../../src/ui/Container";
import { NoteEntry, NotesTimeline } from "../../../../src/ui/lists/Notes";
import { loadNotes } from "../../site/content.functions";
import { Prose } from "../../site/Prose";
import { Site } from "../../site/Site";

export const Route = createFileRoute("/{-$locale}/notes")({
	loader: ({ context }) => loadNotes({ data: context.locale }),
	component: Notes,
});

function Notes() {
	const data = Route.useLoaderData();
	const { locale, intro } = data;
	return (
		<Site frame={data} path="/notes" title={intro.title} description={intro.meta}>
			<Container>
				<PageHeader title={intro.title} description={intro.description} />
				{data.notes.length === 0 ? (
					<Text color="secondary">{pageStrings[locale].notes.empty}</Text>
				) : (
					<NotesTimeline>
						{data.notes.map(({ id, date, look, content }) => (
							<NoteEntry key={id} locale={locale} id={id} date={date} look={look}>
								<Prose value={content} />
							</NoteEntry>
						))}
					</NotesTimeline>
				)}
			</Container>
		</Site>
	);
}
