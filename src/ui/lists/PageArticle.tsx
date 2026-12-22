import type { ReactNode } from "react";

import { Container, PageHeader, Split, type EditProps } from "../Container";

/** A static CMS page: h1 title, then the Portable Text body as children. */
export function PageArticle({
	title,
	titleEditProps,
	children,
}: {
	title: string;
	titleEditProps?: EditProps;
	children?: ReactNode;
}) {
	return (
		<Container>
			<article>
				<PageHeader title={title} titleEditProps={titleEditProps} />
				<Split>{children}</Split>
			</article>
		</Container>
	);
}
