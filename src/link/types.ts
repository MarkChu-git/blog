/** How a link is shown: a record, a stage for a film or a tool, a quotation, or a card. */
export type LinkKind = "sound" | "video" | "frame" | "post" | "page";

export interface Player {
	src: string;
	/** In pixels, for one that is as wide as the text and has a height of its own. */
	height?: number;
	/** Width divided by height, for the others. */
	ratio?: number;
	/** The address of a file: the browser's own player takes it. */
	file?: boolean;
}

/** What is known of a link: all of it is in the text, so that a page never waits for another site. */
export interface LinkData {
	url: string;
	kind: LinkKind;
	site: string;
	title: string;
	author?: string;
	text?: string;
	/** Address of a picture. */
	cover?: string;
	player?: Player;
}
