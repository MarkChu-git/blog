import { Text } from "@astryxdesign/core/Text";

import { Container, PageHeader } from "../Container";
import { PostIndex, type IndexEntry } from "../home/PostIndex";

export interface SeriesPageProps {
	title: string;
	parts: IndexEntry[];
}

/** One series: its parts in reading order. */
export function SeriesPage({ title, parts }: SeriesPageProps) {
	return (
		<Container>
			<PageHeader
				kicker="Series"
				title={title}
				description={parts.length > 1 ? "Best read in order." : undefined}
			/>
			{parts.length === 0 ? (
				<Text color="secondary">No posts in this series yet.</Text>
			) : (
				<PostIndex
					ordered
					level={2}
					entries={parts.map((p, i) => ({ ...p, mark: `Part ${i + 1}` }))}
				/>
			)}
		</Container>
	);
}
