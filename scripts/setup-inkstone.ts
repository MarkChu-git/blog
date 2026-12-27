/**
 * Prepares a real Inkstone for this site: three spaces with their addresses and fields, the hook
 * that clears the cache, and a key for each. Run it once, and again whenever `spaces.ts` changes.
 *
 * INKSTONE_ACCESS_KEY=… bun scripts/setup-inkstone.ts https://blog.example.com
 *
 * The access key may publish; it is made in Inkstone under Settings, Agents, and can be deleted
 * afterwards. The keys of the site go straight to Cloudflare and are never shown. With `--print`
 * they are printed instead, for a site that is somewhere else.
 */
import { inkstone } from "@tuuhub/inkstone/client";
import { $ } from "bun";

import { siteConfig } from "../src/site.config";
import { setUp } from "./spaces";

const address = process.argv.slice(2).find((arg) => !arg.startsWith("--"));
const key = process.env.INKSTONE_ACCESS_KEY;
if (!key || !address) {
	console.error("Usage: INKSTONE_ACCESS_KEY=… bun scripts/setup-inkstone.ts https://your-site");
	process.exit(1);
}
const url = process.env.INKSTONE_URL ?? siteConfig.inkstone;
const secrets = await setUp(inkstone({ url, key }), new URL(address).origin);
for (const [name, value] of Object.entries(secrets)) {
	if (process.argv.includes("--print")) {
		console.log(`${name}=${value}`);
	} else {
		// oxlint-disable-next-line no-await-in-loop -- each asks for the same Worker
		await $`bunx wrangler secret put ${name} --name blog < ${new Response(value)}`;
	}
}
console.log(`${url} knows the site at ${address}.`);
