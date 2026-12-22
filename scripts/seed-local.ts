/**
 * Seed the local (miniflare) database with seed/seed.json, so the production build can be previewed
 * and tested against real content.
 *
 * A fresh database needs EmDash's setup step, and the only unattended way through it is the
 * dev-server bypass. So: start `astro dev`, call the bypass (which applies the bundled seed,
 * content included), then stop the server. Local data lives in .cloudflare/state and is
 * gitignored.
 *
 * Run with `bun scripts/seed-local.ts`.
 */
import { sleep, spawn } from "bun";

const PORT = Number(process.env.SEED_PORT ?? 4399);
const BASE = `http://localhost:${PORT}`;

const dev = spawn(["bunx", "astro", "dev", "--port", String(PORT)], {
	stdout: "ignore",
	stderr: "pipe",
	env: { ...process.env, ASTRO_TELEMETRY_DISABLED: "1" },
});

async function waitForServer(): Promise<void> {
	for (let i = 0; i < 90; i++) {
		try {
			const res = await fetch(`${BASE}/_emdash/api/setup/status`);
			if (res.ok) {
				return;
			}
		} catch {
			// not up yet
		}
		await sleep(1000);
	}
	throw new Error("The dev server did not start within 90 seconds.");
}

try {
	await waitForServer();
	const statusRes = await fetch(`${BASE}/_emdash/api/setup/status`);
	const status: { data?: { needsSetup?: boolean } } = await statusRes.json();
	if (status.data?.needsSetup === false) {
		console.log("Database already set up; nothing to do.");
	} else {
		// EmDash allows a request only so many queries, and the seed in two languages needs more than
		// one request's worth. What is there already is skipped, so asking again finishes the job.
		let httpStatus = 0;
		for (let attempt = 0; attempt < 3 && (httpStatus === 0 || httpStatus >= 500); attempt++) {
			const res = await fetch(`${BASE}/_emdash/api/setup/dev-bypass?redirect=/`, {
				redirect: "manual",
			});
			httpStatus = res.status;
		}
		if (httpStatus >= 400) {
			throw new Error(`dev-bypass failed: HTTP ${httpStatus}`);
		}
		// Rendering the home page runs migrations and the seed if they are still pending.
		const home = await fetch(`${BASE}/posts`);
		if (!home.ok) {
			throw new Error(`/posts returned ${home.status} after seeding`);
		}
		console.log("Seeded the local database from seed/seed.json.");
	}
} finally {
	dev.kill();
	await dev.exited;
}
