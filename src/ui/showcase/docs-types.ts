export interface DocLink {
	href: string;
	title: string;
	summary?: string | null;
}

/** A section of docs, already ordered by the `order` field. */
export interface DocGroup {
	label: string;
	docs: DocLink[];
}
