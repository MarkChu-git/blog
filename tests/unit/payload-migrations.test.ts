import { readdirSync, readFileSync } from "node:fs";

import { describe, expect, it } from "vite-plus/test";

const DIRECTORY = "payload/src/migrations";
const FIRST = "20261223_064532_initial.ts";
const migrations = readdirSync(DIRECTORY).filter((file) => /^\d+_.*\.ts$/u.test(file));

/** What a migration does on its way forward. */
const up = (file: string) =>
	readFileSync(`${DIRECTORY}/${file}`, "utf8").split("export async function down")[0];

/**
 * To change a table, Drizzle makes a new one, copies the rows and drops the old one with foreign
 * keys switched off. D1 ignores that switch: dropping a table empties what refers to it, and the
 * migration still ends with "Done". Making a field required, or no longer required, is enough to
 * lose every translation of a collection. A migration like that has to be written by hand and tried
 * on a copy of the real database first; one that has been says so in a comment.
 */
describe("migrations of payload/", () => {
	it("begin with the first one", () => {
		expect(migrations.toSorted()[0]).toBe(FIRST);
	});

	it.each(migrations)("%s drops nothing that holds content", (file) => {
		const text = up(file);
		expect(/DROP (?:TABLE|COLUMN)/iu.test(text) && !text.includes("tried on a copy:")).toBe(false);
	});
});
