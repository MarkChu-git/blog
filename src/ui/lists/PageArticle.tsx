import type { ReactNode } from "react";

import { Container, PageHeader } from "../Container";

/** A static CMS page: h1 title, then the Portable Text body as children. */
export function PageArticle({
	title,
	titleEditProps,
	children,
}: {
	title: string;
	titleEditProps?: Partial<{ "data-emdash-ref": string }>;
	children?: ReactNode;
}) {
	return (
		<Container>
			<article>
				<PageHeader title={<span {...titleEditProps}>{title}</span>} />
				{children}
			</article>
		</Container>
	);
}
