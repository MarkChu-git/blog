import { describe, expect, it } from "vite-plus/test";

import { formatDate, formatDateShort } from "../../src/ui/format";

describe("formatDate", () => {
	it("formats a date as a long US date", () => {
		expect(formatDate(new Date("2026-12-20T12:00:00Z"))).toBe("December 20, 2026");
	});
	it("accepts ISO strings", () => {
		expect(formatDate("2026-01-05T12:00:00Z")).toBe("January 5, 2026");
	});
	it("returns an empty string for missing or invalid input", () => {
		expect(formatDate(null)).toBe("");
		expect(formatDate(void 0)).toBe("");
		expect(formatDate("not a date")).toBe("");
	});
});

describe("formatDateShort", () => {
	it("formats as a short US date", () => {
		expect(formatDateShort("2026-12-20T23:59:00Z")).toBe("Dec 20, 2026");
	});
	it("returns an empty string for missing or invalid input", () => {
		expect(formatDateShort(null)).toBe("");
		expect(formatDateShort("nope")).toBe("");
	});
});
