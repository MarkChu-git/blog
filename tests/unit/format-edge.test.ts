import { afterEach, describe, expect, it } from "vite-plus/test";

import { formatDate, formatDateShort } from "../../src/ui/format";

const originalTz = process.env.TZ;

/** Run `fn` with the process time zone switched to `tz`. */
function inTimeZone<T>(tz: string, fn: () => T): T {
	process.env.TZ = tz;
	return fn();
}

afterEach(() => {
	if (originalTz === undefined) {
		delete process.env.TZ;
	} else {
		process.env.TZ = originalTz;
	}
});

describe("formatDate: long US dates", () => {
	it("formats ISO instants in the local calendar", () => {
		const cases: [string, string][] = [
			["2026-01-01T12:00:00Z", "January 1, 2026"],
			["2026-02-28T12:00:00Z", "February 28, 2026"],
			["2024-02-29T12:00:00Z", "February 29, 2024"],
			["2026-12-31T12:00:00Z", "December 31, 2026"],
			["1970-01-01T12:00:00Z", "January 1, 1970"],
			["2026-07-04T12:00:00.123Z", "July 4, 2026"],
			["2026-03-09T12:00:00+00:00", "March 9, 2026"],
			["2026-05-03T12:00:00Z", "May 3, 2026"],
		];
		for (const [input, expected] of cases) {
			expect(
				inTimeZone("UTC", () => formatDate(input)),
				`[${input}]`,
			).toBe(expected);
		}
	});

	it("accepts a Date object and an ISO string identically", () => {
		const iso = "2026-12-20T12:00:00Z";
		expect(formatDate(new Date(iso))).toBe(formatDate(iso));
	});

	it("returns an empty string for missing or unparseable input", () => {
		const inputs = [
			null,
			undefined,
			"",
			"   ",
			"next tuesday",
			"2026-13-01",
			"2026-02-45T00:00:00Z",
			new Date(Number.NaN),
		];
		for (const input of inputs) {
			expect(formatDate(input), `[${String(input)}]`).toBe("");
		}
	});
});

describe("formatDate: time zones", () => {
	const instant = "2026-12-20T23:30:00Z";

	it("renders the local calendar date of an instant", () => {
		const cases: [string, string][] = [
			["UTC", "December 20, 2026"],
			["America/Los_Angeles", "December 20, 2026"],
			["Asia/Tokyo", "December 21, 2026"],
			["Pacific/Kiritimati", "December 21, 2026"],
			["Pacific/Pago_Pago", "December 20, 2026"],
		];
		for (const [tz, expected] of cases) {
			expect(
				inTimeZone(tz, () => formatDate(instant)),
				`[${tz}]`,
			).toBe(expected);
		}
	});

	it("keeps the compact date on the UTC calendar regardless of the local zone", () => {
		for (const tz of ["UTC", "Asia/Tokyo", "America/Los_Angeles", "Pacific/Kiritimati"]) {
			expect(
				inTimeZone(tz, () => formatDateShort(instant)),
				`[${tz}]`,
			).toBe("2026-12-20");
		}
	});
});

describe("formatDateShort: YYYY-MM-DD", () => {
	it("formats the UTC calendar date, zero-padded", () => {
		const cases: [string, string][] = [
			["2026-12-20T00:00:00Z", "2026-12-20"],
			["2026-12-20T23:59:59.999Z", "2026-12-20"],
			["2024-02-29T08:00:00Z", "2024-02-29"],
			["1970-01-01T00:00:00Z", "1970-01-01"],
			["0001-01-01T00:00:00Z", "0001-01-01"],
			["9999-12-31T23:59:59Z", "9999-12-31"],
			["2026-01-01T00:00:00+14:00", "2025-12-31"],
			["2026-01-01T00:00:00-12:00", "2026-01-01"],
			["2026-06-15", "2026-06-15"],
		];
		for (const [input, expected] of cases) {
			expect(formatDateShort(input), `[${input}]`).toBe(expected);
		}
	});

	it("accepts a Date object", () => {
		const noon = new Date(Date.UTC(2026, 11, 20, 12));
		expect(formatDateShort(noon)).toBe("2026-12-20");
		expect(formatDateShort(new Date(0))).toBe("1970-01-01");
	});

	it("returns an empty string for unparseable input", () => {
		for (const input of ["", "  ", "not-a-date", new Date(Number.NaN)]) {
			expect(formatDateShort(input), `[${String(input)}]`).toBe("");
		}
	});

	it("always matches the compact pattern for valid input", () => {
		for (let day = 0; day < 400; day += 13) {
			const out = formatDateShort(new Date(Date.UTC(2025, 0, 1 + day)));
			expect(out).toMatch(/^\d{4}-\d{2}-\d{2}$/u);
		}
	});

	it("sorts lexicographically in chronological order", () => {
		const dates = ["2026-12-20T00:00:00Z", "2025-01-02T00:00:00Z", "2026-02-03T00:00:00Z"];
		const sorted = dates.map((d) => formatDateShort(d)).toSorted();
		expect(sorted).toStrictEqual(["2025-01-02", "2026-02-03", "2026-12-20"]);
	});
});
