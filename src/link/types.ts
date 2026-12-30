/** What a link leads to: something to hear, to watch, to use, to play, a post, or a page. */
export type LinkKind = "sound" | "video" | "frame" | "game" | "post" | "page";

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
	/** The same, but it is a drawing: turned round, it is as good on a dark page. */
	turns?: boolean;
	/**
	 * What its page says of a scheme, where that is not the theme it wears: the browser paints white
	 * or black behind a frame that says another one than its page. "light" is also what one is that
	 * says nothing, and "light dark" is that of the system, whatever was chosen here.
	 */
	scheme?: "light" | "light dark";
	/** Music that keeps the card of its own site, in the place of the record (Song.astro). */
	keeps?: boolean;
	/** Music whose player does what the key on our card says, out of sight (src/scripts/deck.ts). */
	obeys?: boolean;
	/** The address of a file: the browser's own player takes it. */
	file?: boolean;
}

/** What is on the card of a song or a game. */
export interface Said {
	title: string;
	by?: string;
	cover?: string;
}

/** What is known of a link: all of it is in the text, so that a page never waits for another site. */
export interface LinkData {
	url: string;
	kind: LinkKind;
	site: string;
	title: string;
	author?: string;
	text?: string;
	/** The same before anything was taken out of it. */
	said?: string;
	/** Address of a picture. */
	cover?: string;
	player?: Player;
}
