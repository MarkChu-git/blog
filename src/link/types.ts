/** What a link leads to: something to hear, to watch, to use, a post, or a page. */
export type LinkKind = "sound" | "video" | "frame" | "post" | "page";

/** What another site has for being shown on this one. `{host}` and `{theme}` are filled in later. */
export interface Player {
	src: string;
	/** In pixels, for one that is as wide as the text and has a height of its own. */
	height?: number;
	/** Width divided by height, for the others. */
	ratio?: number;
	/** What to add to the address so that it plays at once, for one opened by a key of ours. */
	starts?: string;
	/** A post, which says how tall it is when it is there. */
	grows?: boolean;
	/** This site draws it itself (src/pages/embed/post.astro), and `src` is empty. */
	here?: boolean;
	/** It is light whatever the page is, and shows the page around itself. */
	light?: boolean;
	/** The empty edge it has around itself, in pixels. */
	edge?: number;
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
