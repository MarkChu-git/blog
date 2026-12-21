import { handleRoomUpgrade } from "@emdash-cms/cloudflare/worker";
import { createExecutionContext, waitOnExecutionContext } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { CLOSE_CODES } from "emdash/internal/co-editing";
import { beforeEach, describe, expect, it } from "vite-plus/test";

import worker from "../../src/worker";
import { astroCalls } from "./stubs/astro-handler";

/** Exactly as long as a room token a real room issues: 32 random bytes in unpadded base64url. */
const TOKEN = "A".repeat(43);
const ENTRY_ID = "01JABCDEFGHJKMNPQRSTVWXYZ0";
const ROOM_PATH = `/_emdash/api/content/posts/${ENTRY_ID}/room`;

interface RoomCall {
	name: string;
	url: string;
}

function fakeRooms(calls: RoomCall[]): DurableObjectNamespace {
	return {
		getByName: (name: string) => ({
			fetch: (request: Request) => {
				calls.push({ name, url: request.url });
				return Promise.resolve(new Response(`room:${name}`));
			},
		}),
	} as unknown as DurableObjectNamespace;
}

function upgrade(path: string, init: RequestInit = {}) {
	return new Request(`https://site.test${path}`, {
		headers: { Upgrade: "websocket", ...(init.headers as Record<string, string> | undefined) },
		...init,
	});
}

// The Workers runtime hands the handler a request carrying `cf` properties; a plain one is fine here.
type WorkerRequest = Parameters<NonNullable<typeof worker.fetch>>[0];

async function fetchThroughWorker(request: Request, bindings: object = env) {
	const ctx = createExecutionContext();
	const response = await worker.fetch?.(request as WorkerRequest, bindings, ctx);
	await waitOnExecutionContext(ctx);
	return response;
}

beforeEach(() => {
	astroCalls.length = 0;
});

describe("fetch routing to the Astro handler", () => {
	it.each([
		"/",
		"/posts",
		"/posts/hello-world",
		"/search?q=astro",
		"/rss.xml",
		"/category/notes",
		"/_emdash/admin",
	])("delegates %s to Astro", async (path) => {
		const res = await fetchThroughWorker(new Request(`https://site.test${path}`));
		await expect(res.text()).resolves.toBe(`astro:${path.split("?")[0]}`);
	});

	it("passes the original request, bindings and execution context to Astro", async () => {
		const request = new Request("https://site.test/posts");
		const ctx = createExecutionContext();
		await worker.fetch?.(request as WorkerRequest, env, ctx);
		expect(astroCalls).toHaveLength(1);
		expect(astroCalls[0]?.request).toBe(request);
		expect(astroCalls[0]?.env).toBe(env);
		expect(astroCalls[0]?.ctx).toBe(ctx);
	});

	it("rejects non-GET methods on public pages with 405 and never reaches Astro", async () => {
		const before = astroCalls.length;
		for (const method of ["POST", "PUT", "DELETE", "PATCH"]) {
			const res = await fetchThroughWorker(
				new Request("https://site.test/posts/hello", { method, body: "{}" }),
			);
			expect(res.status).toBe(405);
			expect(res.headers.get("Allow")).toBe("GET, HEAD, OPTIONS");
		}
		expect(astroCalls).toHaveLength(before);
	});

	it("forwards non-GET methods under /_emdash/ untouched", async () => {
		for (const method of ["POST", "PUT", "DELETE", "PATCH"]) {
			const res = await fetchThroughWorker(
				new Request("https://site.test/_emdash/api/x", { method, body: "{}" }),
			);
			expect(res.status).toBe(200);
		}
		expect(astroCalls.map((c) => c.request.method)).toStrictEqual([
			"POST",
			"PUT",
			"DELETE",
			"PATCH",
		]);
	});

	it("adds the security headers to a public page and not to EmDash's own paths", async () => {
		const page = await fetchThroughWorker(new Request("https://site.test/posts"));
		expect(page.headers.get("Content-Security-Policy")).toContain("frame-ancestors 'self'");
		expect(page.headers.has("Cross-Origin-Opener-Policy")).toBe(false);
		expect(page.headers.get("Strict-Transport-Security")).toContain("max-age=");
		const admin = await fetchThroughWorker(new Request("https://site.test/_emdash/admin"));
		expect(admin.headers.has("Content-Security-Policy")).toBe(false);
		expect(admin.headers.has("Strict-Transport-Security")).toBe(false);
	});

	it("does not add them to a refused method", async () => {
		const res = await fetchThroughWorker(
			new Request("https://site.test/posts", { method: "POST", body: "{}" }),
		);
		expect(res.status).toBe(405);
		expect(res.headers.has("Content-Security-Policy")).toBe(false);
	});

	it("handles many concurrent requests independently", async () => {
		const paths = Array.from({ length: 30 }, (_, i) => `/posts/p${i}`);
		const bodies = await Promise.all(
			paths.map((p) =>
				fetchThroughWorker(new Request(`https://site.test${p}`)).then((r) => r.text()),
			),
		);
		expect(bodies).toStrictEqual(paths.map((p) => `astro:${p}`));
	});
});

describe("co-editing room upgrades", () => {
	it("hands a valid room upgrade to the room's Durable Object and returns its response", async () => {
		const calls: RoomCall[] = [];
		const res = await fetchThroughWorker(upgrade(`${ROOM_PATH}?token=${TOKEN}`), {
			...env,
			EMDASH_ROOMS: fakeRooms(calls),
		});
		await expect(res.text()).resolves.toBe(`room:posts:${ENTRY_ID}`);
		expect(calls).toHaveLength(1);
		expect(astroCalls).toHaveLength(0);
	});

	it("names the room {collection}:{entry id}", async () => {
		const calls: RoomCall[] = [];
		await fetchThroughWorker(upgrade(`/_emdash/api/content/notes/abc123/room?token=${TOKEN}`), {
			EMDASH_ROOMS: fakeRooms(calls),
		});
		expect(calls[0]?.name).toBe("notes:abc123");
	});

	it("also matches a room path under a base path", async () => {
		const calls: RoomCall[] = [];
		await fetchThroughWorker(upgrade(`/blog${ROOM_PATH}?token=${TOKEN}`), {
			EMDASH_ROOMS: fakeRooms(calls),
		});
		expect(calls).toHaveLength(1);
	});

	it("matches the Upgrade header case-insensitively", async () => {
		const calls: RoomCall[] = [];
		const request = new Request(`https://site.test${ROOM_PATH}?token=${TOKEN}`, {
			headers: { Upgrade: "WebSocket" },
		});
		await fetchThroughWorker(request, { EMDASH_ROOMS: fakeRooms(calls) });
		expect(calls).toHaveLength(1);
	});

	it("falls through to Astro when the site has no EMDASH_ROOMS binding", async () => {
		const res = await fetchThroughWorker(upgrade(`${ROOM_PATH}?token=${TOKEN}`));
		await expect(res.text()).resolves.toBe(`astro:${ROOM_PATH}`);
	});

	it("falls through to Astro without a token", async () => {
		const calls: RoomCall[] = [];
		const res = await fetchThroughWorker(upgrade(ROOM_PATH), { EMDASH_ROOMS: fakeRooms(calls) });
		await expect(res.text()).resolves.toBe(`astro:${ROOM_PATH}`);
		expect(calls).toHaveLength(0);
	});

	it("falls through to Astro for a plain GET to the room path", async () => {
		const calls: RoomCall[] = [];
		const res = await fetchThroughWorker(
			new Request(`https://site.test${ROOM_PATH}?token=${TOKEN}`),
			{
				EMDASH_ROOMS: fakeRooms(calls),
			},
		);
		await expect(res.text()).resolves.toBe(`astro:${ROOM_PATH}`);
		expect(calls).toHaveLength(0);
	});

	it("falls through to Astro for non-GET upgrade requests", async () => {
		const calls: RoomCall[] = [];
		const res = await fetchThroughWorker(
			upgrade(`${ROOM_PATH}?token=${TOKEN}`, { method: "POST", body: "x" }),
			{
				EMDASH_ROOMS: fakeRooms(calls),
			},
		);
		await expect(res.text()).resolves.toBe(`astro:${ROOM_PATH}`);
		expect(calls).toHaveLength(0);
	});

	it.each([
		"/_emdash/api/content/posts/room",
		"/_emdash/api/content//x/room",
		"/_emdash/api/content/posts/x/room/extra",
		"/_emdash/api/content/posts/x/rooms",
		"/other/posts/x/room",
	])("does not treat %s as a room path", async (path) => {
		const calls: RoomCall[] = [];
		const res = await fetchThroughWorker(upgrade(`${path}?token=${TOKEN}`), {
			EMDASH_ROOMS: fakeRooms(calls),
		});
		await expect(res.text()).resolves.toBe(`astro:${path}`);
		expect(calls).toHaveLength(0);
	});

	it.each(["short", "A".repeat(42), "A".repeat(44), `${"A".repeat(42)}!`, `${"A".repeat(41)}=_`])(
		"refuses a malformed token (%#) with a busy close instead of reaching the room",
		async (token) => {
			const calls: RoomCall[] = [];
			const res = await fetchThroughWorker(
				upgrade(`${ROOM_PATH}?token=${encodeURIComponent(token)}`),
				{
					EMDASH_ROOMS: fakeRooms(calls),
				},
			);
			expect(calls).toHaveLength(0);
			expect(res.status).toBe(101);
			const socket = (res as Response & { webSocket: WebSocket | null }).webSocket;
			expect(socket).not.toBeNull();
			const closed = Promise.withResolvers<CloseEvent>();
			socket?.addEventListener("close", closed.resolve);
			socket?.accept();
			const event = await closed.promise;
			expect(event.code).toBe(CLOSE_CODES.busy);
			expect(event.reason).toBe("No valid token");
		},
	);

	it("accepts the base64url alphabet in a token", async () => {
		const calls: RoomCall[] = [];
		const token = `${"aZ09-_".repeat(7)}a`;
		expect(token).toHaveLength(43);
		await fetchThroughWorker(upgrade(`${ROOM_PATH}?token=${token}`), {
			EMDASH_ROOMS: fakeRooms(calls),
		});
		expect(calls).toHaveLength(1);
	});
});

describe("handleRoomUpgrade", () => {
	it("returns null for requests that are not room upgrades", () => {
		expect(handleRoomUpgrade(new Request("https://site.test/"), {})).toBeNull();
	});

	it("returns null for a room path when the Worker has no room namespace", () => {
		expect(handleRoomUpgrade(upgrade(`${ROOM_PATH}?token=${TOKEN}`), {})).toBeNull();
	});

	it("returns null when the room binding is explicitly undefined", () => {
		expect(
			handleRoomUpgrade(upgrade(`${ROOM_PATH}?token=${TOKEN}`), { EMDASH_ROOMS: undefined }),
		).toBeNull();
	});

	it("returns a promise for a valid upgrade", async () => {
		const result = handleRoomUpgrade(upgrade(`${ROOM_PATH}?token=${TOKEN}`), {
			EMDASH_ROOMS: fakeRooms([]),
		});
		expect(result).toBeInstanceOf(Promise);
		const upgraded = await result;
		await expect(upgraded?.text()).resolves.toBe(`room:posts:${ENTRY_ID}`);
	});

	it("decodes percent-encoded path segments before naming the room", async () => {
		const calls: RoomCall[] = [];
		await handleRoomUpgrade(upgrade(`/_emdash/api/content/posts/a%20b/room?token=${TOKEN}`), {
			EMDASH_ROOMS: fakeRooms(calls),
		});
		expect(calls[0]?.name).toBe("posts:a b");
	});

	it("returns null for a path whose encoding is invalid", () => {
		const result = handleRoomUpgrade(
			upgrade(`/_emdash/api/content/posts/%E0%A4%A/room?token=${TOKEN}`),
			{
				EMDASH_ROOMS: fakeRooms([]),
			},
		);
		expect(result).toBeNull();
	});
});
