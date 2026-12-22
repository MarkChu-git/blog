import * as fc from "fast-check";
import { describe, expect, it } from "vite-plus/test";

import { formatDate, formatDateShort } from "../../src/ui/format";

// Four-digit years only, so the formatted year parses back.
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

	it("is the UTC calendar day for every valid date", async () => {
		await fc.assert(
			fc.property(validDate, (d) => {
				expect(formatDateShort(d)).toMatch(/^[A-Z][a-z]{2} \d{1,2}, \d{4}$/u);
				const day = new Date(`${formatDateShort(d)} UTC`);
				expect(day.toISOString().slice(0, 10)).toBe(d.toISOString().slice(0, 10));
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
