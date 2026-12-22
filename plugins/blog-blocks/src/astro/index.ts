import ButtonLink from "./ButtonLink.astro";
import Callout from "./Callout.astro";
import LinkCard from "./LinkCard.astro";
import YouTube from "./YouTube.astro";

// This export name is required — EmDash merges these into every
// <PortableText> render on the site automatically.
export const blockComponents = {
	callout: Callout,
	linkcard: LinkCard,
	youtube: YouTube,
	button: ButtonLink,
};
