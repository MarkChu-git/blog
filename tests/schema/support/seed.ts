import { readFileSync } from "node:fs";

import type { SeedCollection, SeedContentEntry, SeedFile } from "emdash/seed";

const SEED_URL = new URL("../../../seed/seed.json", import.meta.url);

/** The raw text of seed/seed.json, for tests that care about the file rather than its meaning. */
export const seedText = readFileSync(SEED_URL, "utf8");

/** A fresh deep copy each call, so negative tests can mutate it freely. */
export function loadSeed(): SeedFile {
	return JSON.parse(seedText) as SeedFile;
}

export const seed: SeedFile = loadSeed();

export interface PortableTextNode {
	_type: string;
	_key?: string;
	[key: string]: unknown;
}

export interface SeedEntry {
	collection: string;
	entry: SeedContentEntry;
}

/** Every content entry across every collection, tagged with its collection. */
export function allEntries(source: SeedFile = seed): SeedEntry[] {
	return Object.entries(source.content ?? {}).flatMap(([collection, entries]) =>
		entries.map((entry) => ({ collection, entry })),
	);
}

export function collectionOf(slug: string, source: SeedFile = seed): SeedCollection | undefined {
	return source.collections?.find((collection) => collection.slug === slug);
}

/** Field slugs of every `portableText` field, per collection. */
export function portableTextFields(collection: SeedCollection): string[] {
	return collection.fields.filter((f) => f.type === "portableText").map((f) => f.slug);
}

/** All Portable Text nodes stored in an entry's `portableText` fields. */
export function portableTextOf(
	entry: SeedContentEntry,
	collection: SeedCollection | undefined,
): PortableTextNode[] {
	const fields = collection ? portableTextFields(collection) : [];
	return fields.flatMap((field) => {
		const value = entry.data[field];
		return Array.isArray(value) ? (value as PortableTextNode[]) : [];
	});
}
