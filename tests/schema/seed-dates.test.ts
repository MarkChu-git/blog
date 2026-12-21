import { describe, expect, it } from "vite-plus/test";

import { allEntries, seed } from "./support/seed";

const ISO = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?$/u;
const EARLIEST = Date.parse("2000-01-01T00:00:00Z");
/** A seed is demo content: dates in it should never run ahead of the present by more than a day. */
const latest = () => Date.now() + 24 * 60 * 60 * 1000;

interface DateFinding {
	path: string;
	value: string;
}

/** Every string in `value` that looks like an ISO date, with the JSON path it was found at. */
function findDates(value: unknown, path = "$"): DateFinding[] {
	if (typeof value === "string") {
		return ISO.test(value) ? [{ path, value }] : [];
	}
	if (Array.isArray(value)) {
		return value.flatMap((item, i) => findDates(item, `${path}[${i}]`));
	}
	if (typeof value === "object" && value !== null) {
		return Object.entries(value).flatMap(([key, child]) => findDates(child, `${path}.${key}`));
	}
	return [];
}

/** Whether a finding is a real calendar date, in a sensible range. */
function problem({ value }: DateFinding, now = latest()): string | undefined {
	const time = Date.parse(value);
	if (Number.isNaN(time)) {
		return "not a date";
	}
	const day = /^(\d{4})-(\d{2})-(\d{2})/u.exec(value);
	const roundTrip = new Date(Date.UTC(Number(day?.[1]), Number(day?.[2]) - 1, Number(day?.[3])));
	if (roundTrip.toISOString().slice(0, 10) !== day?.[0]) {
		return "impossible calendar day";
	}
	if (time < EARLIEST) {
		return "before 2000";
	}
	if (time > now) {
		return "in the future";
	}
	return undefined;
}

const dates = findDates(seed);

describe("dates in the seed", () => {
	it("every ISO date in the seed is a real calendar date, in a plausible range", () => {
		for (const finding of dates) {
			expect(problem(finding), `${finding.path} = ${finding.value}`).toBeUndefined();
		}
	});

	it("never schedules an entry in the future, which would hide it from the site", () => {
		for (const { collection, entry } of allEntries()) {
			for (const key of ["publishedAt", "published_at", "createdAt", "created_at", "scheduledAt"]) {
				const value = (entry as unknown as Record<string, unknown>)[key] ?? entry.data[key];
				if (typeof value === "string") {
					expect(Date.parse(value), `${collection}/${entry.slug}.${key}`).toBeLessThanOrEqual(
						latest(),
					);
				}
			}
		}
	});

	it("keeps published entries free of a scheduled publish date", () => {
		for (const { entry } of allEntries().filter((e) => e.entry.status !== "draft")) {
			expect((entry as unknown as Record<string, unknown>).scheduledAt).toBeUndefined();
		}
	});
});

describe("the date checker (mutation tests)", () => {
	const now = Date.parse("2026-06-01T00:00:00Z");

	it.each([
		["2026-02-30", "impossible calendar day"],
		["2026-13-01T00:00:00Z", "not a date"],
		["1999-12-31", "before 2000"],
		["2026-06-02T00:00:01Z", "in the future"],
		["2099-01-01", "in the future"],
	])("flags %s as %s", (value, reason) => {
		expect(problem({ path: "$", value }, now)).toBe(reason);
	});

	it.each(["2026-05-31", "2026-06-01T00:00:00Z", "2024-02-29", "2000-01-02T00:00:00+02:00"])(
		"accepts %s",
		(value) => {
			expect(problem({ path: "$", value }, now)).toBeUndefined();
		},
	);

	it("finds dates at any depth with their paths", () => {
		const found = findDates({
			a: [{ b: "2026-01-01" }],
			c: "not a date",
			d: "2026-01-02T03:04:05Z",
		});
		expect(found).toStrictEqual([
			{ path: "$.a[0].b", value: "2026-01-01" },
			{ path: "$.d", value: "2026-01-02T03:04:05Z" },
		]);
	});

	it("does not mistake version strings or ids for dates", () => {
		expect(findDates({ version: "1", id: "post-1", n: 3, ok: true, none: null })).toStrictEqual([]);
	});
});
