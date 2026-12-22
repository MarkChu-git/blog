import { Text } from "@astryxdesign/core/Text";

import { DEFAULT_LOCALE, type Locale } from "../../i18n/locale";
import { pageStrings } from "../../i18n/page";
import { Container, PageHeader } from "../Container";
import { PostIndex, type IndexEntry } from "./PostIndex";

/** All posts, newest first. */
export function PostsPage({
	posts,
	locale = DEFAULT_LOCALE,
}: {
	posts: IndexEntry[];
	locale?: Locale;
}) {
	const t = pageStrings[locale].posts;
	return (
		<Container>
			<PageHeader title={t.title} />
			{posts.length === 0 ? (
				<Text color="secondary">{t.empty}</Text>
			) : (
				<PostIndex locale={locale} level={2} entries={posts} />
			)}
		</Container>
	);
}
