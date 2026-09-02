import Callout from "./Callout.astro";
import YouTube from "./YouTube.astro";
import ButtonLink from "./ButtonLink.astro";

// This export name is required — EmDash merges these into every
// <PortableText> render on the site automatically.
export const blockComponents = {
	callout: Callout,
	youtube: YouTube,
	button: ButtonLink,
};
