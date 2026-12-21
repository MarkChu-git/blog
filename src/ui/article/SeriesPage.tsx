import { Text } from "@astryxdesign/core/Text";

import { Container, PageHeader } from "../Container";
import type { CoverImage } from "../Cover";
import { PostIndex } from "../home/PostIndex";

export interface SeriesPart {
	href: string;
	title: string;
	excerpt?: string | null;
	date?: Date | string | null;
	image?: CoverImage;
	readingTime: number;
}

export interface SeriesPageProps {
	title: string;
	parts: SeriesPart[];
}

/** One series: its parts in reading order. */
export function SeriesPage({ title, parts }: SeriesPageProps) {
	return (
		<Container>
			<PageHeader
				kicker="Series"
				title={title}
				description={`${parts.length} ${parts.length === 1 ? "part" : "parts"} — best read in order.`}
			/>
			{parts.length === 0 ? (
				<Text color="secondary">No posts in this series yet.</Text>
			) : (
				<PostIndex
					ordered
					level={2}
					entries={parts.map((p, i) => ({
						href: p.href,
						title: p.title,
						summary: p.excerpt,
						date: p.date,
						image: p.image,
						readingTime: p.readingTime,
						mark: `Part ${i + 1}`,
					}))}
				/>
			)}
		</Container>
	);
}
