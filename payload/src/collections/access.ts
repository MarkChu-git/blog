import type { Access } from "payload";

/** Visitors read what is published in the language they ask for; whoever is signed in reads all. */
export const published: Access = ({ req }) =>
	req.user ? true : { _status: { equals: "published" } };

export const anyone: Access = () => true;
