import { Text } from "@astryxdesign/core/Text";

import { DEFAULT_LOCALE, type Locale } from "../../i18n/locale";
import { pageStrings } from "../../i18n/page";
import { Container, PageHeader } from "../Container";
import { PostIndex, type IndexEntry } from "../home/PostIndex";

/** Posts filtered by a taxonomy term (category or tag). */
export function TermPage({
	locale = DEFAULT_LOCALE,
	taxonomy,
	label,
	posts,
}: {
	locale?: Locale;
	taxonomy: "category" | "tag";
	label: string;
	posts: IndexEntry[];
}) {
	const t = pageStrings[locale];
	return (
		<Container>
			<PageHeader
				kicker={t[taxonomy].kicker}
				title={label}
				description={t.postCount(posts.length)}
			/>
			{posts.length === 0 ? (
				<Text color="secondary">{t[taxonomy].empty}</Text>
			) : (
				<PostIndex locale={locale} level={2} entries={posts} />
			)}
		</Container>
	);
}
