/** Stands in for `cloudflare:workers` where a test runs without a Worker. */
export const env: Record<string, string | undefined> = {
	INKSTONE_KEY: "key-of-blog",
	INKSTONE_NOTES_KEY: "key-of-notes",
	INKSTONE_DOCS_KEY: "key-of-docs",
};
