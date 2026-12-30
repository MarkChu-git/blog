import { describe, expect, it } from "vite-plus/test";

import { formatDate, formatDateShort, formatDay, keepNumbers } from "../../src/ui/format";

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

const day = (iso: string) => new Date(`${iso}Z`);

describe("formatDay", () => {
	it.each([
		["the first of a row", "2026-12-20T12:00", undefined, "Dec 20", "12月20日"],
		["one of the same year", "2026-01-05T12:00", "2026-12-20T12:00", "Jan 5", "1月5日"],
		[
			"one of another year",
			"2025-12-31T12:00",
			"2026-01-05T12:00",
			"Dec 31, 2025",
			"2025年12月31日",
		],
		[
			"one at the turn of the year",
			"2026-01-01T00:00",
			"2025-12-31T23:59",
			"Jan 1, 2026",
			"2026年1月1日",
		],
	])("says of %s only what is new", (_, date, before, en, zh) => {
		expect(formatDay(day(date), before === undefined ? before : day(before), "en")).toBe(en);
		expect(formatDay(day(date), before === undefined ? before : day(before), "zh")).toBe(zh);
	});
});

describe("keepNumbers", () => {
	it.each([
		["Part 3: Knives", "Part\u00A03: Knives"],
		["Chapter 12 and part 7", "Chapter\u00A012 and part\u00A07"],
		["第一部 2026", "第一部\u00A02026"],
		["Of 3 cats", "Of\u00A03 cats"],
		["In 3D", "In 3D"],
		["2026 12", "2026 12"],
		["Tools: 5 knives", "Tools: 5 knives"],
		["Part three", "Part three"],
		["Part3", "Part3"],
	])("holds a number to the word before it: %s", (title, kept) => {
		expect(keepNumbers(title)).toBe(kept);
	});
});
