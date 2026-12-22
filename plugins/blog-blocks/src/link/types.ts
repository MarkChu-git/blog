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

export interface LinkCover {
	src: string;
	/** In the media library. Without it the picture is still at its own site. */
	id?: string;
	width?: number;
	height?: number;
}

/** What is known of a link. Kept in the block, so that a page never waits for another site. */
export interface LinkData {
	/** What it was made from: another address in the block means that it is out of date. */
	from: string;
	/** Where it leads, after its redirects. */
	url: string;
	kind: LinkKind;
	site: string;
	title: string;
	author?: string;
	text?: string;
	date?: string;
	cover?: LinkCover;
	player?: Player;
}

/** The saved block. `id` is where EmDash keeps the address of an embed. */
export interface LinkBlock {
	_type: "linkcard";
	_key?: string;
	id?: string;
	/** Written by hand, for a site that gives nothing or something wrong. */
	title?: string;
	text?: string;
	link?: LinkData;
}
