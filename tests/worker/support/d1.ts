import { createDialect } from "@emdash-cms/cloudflare/db/d1";
import { env } from "cloudflare:workers";
import type { Database } from "emdash";
import { runMigrations } from "emdash/db";
import { applySeed, type SeedFile } from "emdash/seed";
import { Kysely } from "kysely";

import seedJson from "../../../seed/seed.json";

/** The site's own seed, typed as the loader sees it. */
export const seed = seedJson as unknown as SeedFile;

/** A Kysely instance over the Worker's real `DB` D1 binding, the way EmDash opens it. */
export function openDb(): Kysely<Database> {
	return new Kysely<Database>({ dialect: createDialect({ binding: "DB" }) });
}

/**
 * Raw rows through the D1 binding, for assertions that should not depend on EmDash's own query
 * layer.
 */
export async function rows<T = Record<string, unknown>>(
	sql: string,
	...params: unknown[]
): Promise<T[]> {
	const { results } = await env.DB.prepare(sql)
		.bind(...params)
		.all<T>();
	return results;
}

export async function scalar<T = number>(sql: string, ...params: unknown[]): Promise<T> {
	const row = await env.DB.prepare(sql)
		.bind(...params)
		.first<Record<string, T>>();
	if (!row) {
		throw new Error(`no row for: ${sql}`);
	}
	return Object.values(row)[0];
}

/** Migrates a fresh database and applies the site's seed with its content. */
export async function migrateAndSeed(db: Kysely<Database>) {
	const migrated = await runMigrations(db);
	const applied = await applySeed(db, seed, { includeContent: true, skipMediaDownload: true });
	return { migrated, applied };
}

/** Names of every table in the database. */
export async function tableNames(): Promise<string[]> {
	const found = await rows<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'");
	return found.map((r) => r.name);
}

/** The `name` column of every row returned by `sql`. */
export async function columnNames(table: string): Promise<string[]> {
	const info = await rows<{ name: string }>(`PRAGMA table_info(${table})`);
	return info.map((c) => c.name);
}
