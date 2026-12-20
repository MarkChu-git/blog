import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import { Container } from "../Container";
import { PostGrid, type PostCardData } from "./PostGrid";

const styles = stylex.create({
	header: {
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-2"],
		marginBlockEnd: spacingVars["--spacing-10"],
	},
});

/** Posts filtered by a taxonomy term (category or tag). */
export function TermPage({
	kind,
	label,
	posts,
	emptyMessage,
}: {
	kind: "Category" | "Tag";
	label: string;
	posts: PostCardData[];
	emptyMessage: string;
}) {
	return (
		<Container width="wide">
			<header {...stylex.props(styles.header)}>
				<Text size="sm" weight="medium" color="accent">
					{kind}
				</Text>
				<Heading level={1} type="display-3">
					{label}
				</Heading>
				<Text color="secondary">
					{posts.length} {posts.length === 1 ? "post" : "posts"}
				</Text>
			</header>
			{posts.length === 0 ? (
				<Text color="secondary">{emptyMessage}</Text>
			) : (
				<PostGrid posts={posts} />
			)}
		</Container>
	);
}
