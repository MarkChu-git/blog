export interface DocLink {
	href: string;
	title: string;
	summary?: string | null;
}

/** A section of docs, in the order they have in Inkstone. */
export interface DocGroup {
	label: string;
	docs: DocLink[];
}
