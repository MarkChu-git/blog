import type { Access } from "payload";

/**
 * What is written is read through the API by its author only; the site's pages ask for themselves
 * (`site/content.ts`). A rule like "what is published" would not hold here: a row is published or a
 * draft in each language by itself, so it would let a visitor read the draft in one language beside
 * the published text in the other, and Payload takes the same rule for old versions.
 */
export const signedIn: Access = ({ req }) => Boolean(req.user);

export const anyone: Access = () => true;
