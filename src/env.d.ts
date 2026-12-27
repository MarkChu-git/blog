/// <reference types="astro/client" />

interface ImportMetaEnv {
	/** Where Inkstone is (`astro.config.ts`). */
	readonly INKSTONE_URL: string;
}

declare namespace Cloudflare {
	/** Secrets of the Worker: the site keys of the three spaces. */
	interface Env {
		INKSTONE_KEY?: string;
		INKSTONE_NOTES_KEY?: string;
		INKSTONE_DOCS_KEY?: string;
	}
}
