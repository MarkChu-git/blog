import { env } from "cloudflare:workers";
import { beforeAll, describe, expect, it } from "vite-plus/test";

beforeAll(async () => {
	await env.DB.exec(
		"CREATE TABLE IF NOT EXISTS probe (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE, n INTEGER NOT NULL DEFAULT 0)",
	);
});

let counter = 0;
const unique = (prefix: string) => `${prefix}-${++counter}-${crypto.randomUUID()}`;

describe("the D1 binding (DB)", () => {
	it("is a D1 database exposing the full prepared-statement API", () => {
		for (const method of ["prepare", "batch", "exec", "dump", "withSession"] as const) {
			expect(env.DB[method]).toBeTypeOf("function");
		}
	});

	it("inserts and reads back a row with bound parameters", async () => {
		const name = unique("a");
		const insert = await env.DB.prepare("INSERT INTO probe (name, n) VALUES (?, ?)")
			.bind(name, 7)
			.run();
		expect(insert.success).toBe(true);
		expect(insert.meta.changes).toBe(1);
		expect(insert.meta.last_row_id).toBeGreaterThan(0);
		const row = await env.DB.prepare("SELECT name, n FROM probe WHERE name = ?").bind(name).first();
		expect(row).toStrictEqual({ name, n: 7 });
	});

	it("returns null from first() when nothing matches", async () => {
		await expect(
			env.DB.prepare("SELECT * FROM probe WHERE name = ?").bind(unique("none")).first(),
		).resolves.toBeNull();
	});

	it("returns a single column when first() is given a column name", async () => {
		const name = unique("col");
		await env.DB.prepare("INSERT INTO probe (name, n) VALUES (?, 3)").bind(name).run();
		await expect(
			env.DB.prepare("SELECT n FROM probe WHERE name = ?").bind(name).first("n"),
		).resolves.toBe(3);
	});

	it("applies column defaults", async () => {
		const name = unique("default");
		await env.DB.prepare("INSERT INTO probe (name) VALUES (?)").bind(name).run();
		await expect(
			env.DB.prepare("SELECT n FROM probe WHERE name = ?").bind(name).first("n"),
		).resolves.toBe(0);
	});

	it("returns rows as arrays through raw()", async () => {
		const name = unique("raw");
		await env.DB.prepare("INSERT INTO probe (name, n) VALUES (?, 9)").bind(name).run();
		const raw = await env.DB.prepare("SELECT name, n FROM probe WHERE name = ?").bind(name).raw();
		expect(raw).toStrictEqual([[name, 9]]);
	});

	it("reports result metadata from all()", async () => {
		const result = await env.DB.prepare("SELECT * FROM probe LIMIT 1").all();
		expect(result.success).toBe(true);
		expect(result.meta.rows_read).toBeGreaterThanOrEqual(0);
		expect(Array.isArray(result.results)).toBe(true);
	});

	it("runs a batch atomically and returns one result per statement", async () => {
		const a = unique("batch-a");
		const b = unique("batch-b");
		const results = await env.DB.batch([
			env.DB.prepare("INSERT INTO probe (name, n) VALUES (?, 1)").bind(a),
			env.DB.prepare("INSERT INTO probe (name, n) VALUES (?, 2)").bind(b),
			env.DB.prepare("SELECT COUNT(*) AS c FROM probe WHERE name IN (?, ?)").bind(a, b),
		]);
		expect(results).toHaveLength(3);
		expect(results[2]?.results).toStrictEqual([{ c: 2 }]);
	});

	it("rolls the whole batch back when one statement fails", async () => {
		const ok = unique("rollback-ok");
		await expect(
			env.DB.batch([
				env.DB.prepare("INSERT INTO probe (name) VALUES (?)").bind(ok),
				env.DB.prepare("INSERT INTO probe (name) VALUES (NULL)"),
			]),
		).rejects.toThrow(/./u);
		await expect(
			env.DB.prepare("SELECT * FROM probe WHERE name = ?").bind(ok).first(),
		).resolves.toBeNull();
	});

	it("enforces UNIQUE constraints", async () => {
		const name = unique("unique");
		await env.DB.prepare("INSERT INTO probe (name) VALUES (?)").bind(name).run();
		await expect(
			env.DB.prepare("INSERT INTO probe (name) VALUES (?)").bind(name).run(),
		).rejects.toThrow(/UNIQUE/u);
	});

	it("enforces NOT NULL constraints", async () => {
		await expect(env.DB.prepare("INSERT INTO probe (name) VALUES (NULL)").run()).rejects.toThrow(
			/NOT NULL/u,
		);
	});

	it("rejects malformed SQL with a readable error", async () => {
		await expect(env.DB.prepare("SELEKT 1").run()).rejects.toThrow(/syntax error/iu);
	});

	it("treats bound parameters as data, never as SQL", async () => {
		const hostile = `x'; DROP TABLE probe; --`;
		await env.DB.prepare("INSERT INTO probe (name) VALUES (?)").bind(hostile).run();
		const row = await env.DB.prepare("SELECT name FROM probe WHERE name = ?")
			.bind(hostile)
			.first("name");
		expect(row).toBe(hostile);
		await expect(
			env.DB.prepare("SELECT COUNT(*) AS c FROM probe").first("c"),
		).resolves.toBeGreaterThan(0);
	});

	it("round-trips unicode, empty strings and large text", async () => {
		const values = ["日本語 – émoji 🚀", "", "x".repeat(100_000)];
		for (const value of values) {
			const name = `${unique("text")}|${value}`;
			await env.DB.prepare("INSERT INTO probe (name) VALUES (?)").bind(name).run();
			await expect(
				env.DB.prepare("SELECT name FROM probe WHERE name = ?").bind(name).first("name"),
			).resolves.toBe(name);
		}
	});

	it("updates and deletes report affected row counts", async () => {
		const name = unique("mut");
		await env.DB.prepare("INSERT INTO probe (name, n) VALUES (?, 1)").bind(name).run();
		const update = await env.DB.prepare("UPDATE probe SET n = n + 1 WHERE name = ?")
			.bind(name)
			.run();
		expect(update.meta.changes).toBe(1);
		const remove = await env.DB.prepare("DELETE FROM probe WHERE name = ?").bind(name).run();
		expect(remove.meta.changes).toBe(1);
		const none = await env.DB.prepare("DELETE FROM probe WHERE name = ?").bind(name).run();
		expect(none.meta.changes).toBe(0);
	});

	it("opens a read session with a bookmark-capable API", async () => {
		const session = env.DB.withSession();
		const row = await session.prepare("SELECT 1 AS one").first();
		expect(row).toStrictEqual({ one: 1 });
		expect(session.getBookmark()).toMatch(/^[\da-f-]+$/u);
	});

	it("serialises concurrent writes without losing any", async () => {
		const names = Array.from({ length: 25 }, () => unique("concurrent"));
		await Promise.all(
			names.map((name) => env.DB.prepare("INSERT INTO probe (name) VALUES (?)").bind(name).run()),
		);
		const marks = names.map(() => "?").join(",");
		const count = await env.DB.prepare(`SELECT COUNT(*) AS c FROM probe WHERE name IN (${marks})`)
			.bind(...names)
			.first("c");
		expect(count).toBe(names.length);
	});
});
