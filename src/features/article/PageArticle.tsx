import type { ReactNode } from "react";

import { Container, PageHeader, Split } from "../../ui/Container";

/** A page of its own, such as About: h1 title, then its text as children. */
export function PageArticle({ title, children }: { title: string; children?: ReactNode }) {
	return (
		<Container>
			<article>
				<PageHeader title={title} />
				<Split>{children}</Split>
			</article>
		</Container>
	);
}
