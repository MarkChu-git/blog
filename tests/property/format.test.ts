import * as fc from "fast-check";
import { describe, expect, it } from "vite-plus/test";

import { formatDate, formatDateShort } from "../../src/ui/format";

// Four-digit years only: toISOString switches to a signed six-digit year outside this range.
const validDate = fc.date({
	min: new Date("1000-01-02T00:00:00Z"),
	max: new Date("9998-12-30T00:00:00Z"),
	noInvalidDate: true,
});
const anyDate = fc.oneof(validDate, fc.constant(new Date(Number.NaN)));
const anyInput = fc.oneof(anyDate, fc.string(), fc.constant(null), fc.constant(void 0));

describe("formatDateShort", () => {
	it("never throws and always returns a string", async () => {
		await fc.assert(
			fc.property(anyInput, (input) => {
				expect(formatDateShort(input)).toBeTypeOf("string");
				expect(formatDate(input)).toBeTypeOf("string");
			}),
		);
	});

	it("is YYYY-MM-DD in UTC for every valid date", async () => {
		await fc.assert(
			fc.property(validDate, (d) => {
				expect(formatDateShort(d)).toMatch(/^\d{4}-\d{2}-\d{2}$/u);
				expect(formatDateShort(d)).toBe(d.toISOString().slice(0, 10));
			}),
		);
	});

	it("is stable across a Date -> ISO string round trip", async () => {
		await fc.assert(
			fc.property(validDate, (d) => {
				expect(formatDateShort(d.toISOString())).toBe(formatDateShort(d));
			}),
		);
	});

	it("is monotonic: a later instant never sorts before an earlier one", async () => {
		await fc.assert(
			fc.property(validDate, validDate, (a, b) => {
				const [early, late] = a <= b ? [a, b] : [b, a];
				const pair = [formatDateShort(early), formatDateShort(late)];
				expect(pair.toSorted()).toStrictEqual(pair);
			}),
		);
	});

	it("is empty exactly for nullish and unparsable input", async () => {
		await fc.assert(
			fc.property(fc.string(), (s) => {
				const parsable = !Number.isNaN(new Date(s).getTime());
				expect(formatDateShort(s) === "").toBe(s === "" || !parsable);
			}),
		);
	});
});

describe("formatDate", () => {
	it("renders 'Month D, YYYY' for every valid date", async () => {
		await fc.assert(
			fc.property(validDate, (d) => {
				expect(formatDate(d)).toMatch(/^[A-Z][a-z]+ \d{1,2}, \d{4}$/u);
			}),
		);
	});
});
