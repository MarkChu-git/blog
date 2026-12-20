/**
 * Stands in for `astro/app/entrypoint`, which in a real build pulls the generated
 * `virtual:astro:app` module. The Worker caches whatever this returns on `globalThis`, so tests
 * that need a different app set the cache key directly.
 */
export function createApp(): { manifest: { cacheProvider?: undefined } } {
	return { manifest: {} };
}
