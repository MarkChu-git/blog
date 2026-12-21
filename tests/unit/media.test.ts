import { describe, expect, it } from "vite-plus/test";

import { toImage } from "../../src/ui/showcase/media";

describe("toImage: no image", () => {
	it("is undefined for anything that is not a usable image object", () => {
		const values: Record<string, unknown> = {
			undefined,
			null: null,
			"an empty string": "",
			"a string": "/a.jpg",
			"a number": 42,
			false: false,
			"an empty object": {},
			"an empty src and no key": { src: "" },
			"non-string src and id": { src: 1, id: 2 },
			"a non-string storage key": { meta: { storageKey: 7 } },
			"an empty id": { id: "" },
		};
		for (const [label, value] of Object.entries(values)) {
			expect(toImage(value), `[${label}]`).toBeUndefined();
		}
	});
});

describe("toImage: explicit src", () => {
	it("returns the src with the alt text and no dimensions", () => {
		expect(toImage({ src: "https://cdn.example/a.jpg", alt: "A cat" })).toStrictEqual({
			src: "https://cdn.example/a.jpg",
			alt: "A cat",
			width: undefined,
			height: undefined,
		});
	});

	it("prefers the explicit src over a storage key and id", () => {
		const out = toImage({ src: "/x.jpg", id: "abc", meta: { storageKey: "key" } });
		expect(out?.src).toBe("/x.jpg");
	});

	it("normalises the alt text to a string", () => {
		const cases: [unknown, string][] = [
			[undefined, ""],
			[5, ""],
			[null, ""],
			["", ""],
			["猫 🐈", "猫 🐈"],
		];
		for (const [alt, expected] of cases) {
			expect(toImage({ src: "/a.jpg", alt })?.alt, `[${String(alt)}]`).toBe(expected);
		}
	});
});

describe("toImage: local media endpoint", () => {
	it("keys the endpoint by meta.storageKey first", () => {
		expect(toImage({ id: "ULID", meta: { storageKey: "2026/a.jpg" } })?.src).toBe(
			"/_emdash/api/media/file/2026/a.jpg",
		);
	});

	it("falls back to the id", () => {
		expect(toImage({ id: "01HZ", alt: "x" })).toMatchObject({
			src: "/_emdash/api/media/file/01HZ",
			alt: "x",
		});
	});

	it("uses the id when src is an empty string", () => {
		expect(toImage({ src: "", id: "01HZ" })?.src).toBe("/_emdash/api/media/file/01HZ");
	});

	it("uses the id when the storage key is not a string", () => {
		expect(toImage({ id: "01HZ", meta: { storageKey: null } })?.src).toBe(
			"/_emdash/api/media/file/01HZ",
		);
	});
});

describe("toImage: dimensions", () => {
	it("keeps only finite positive numbers as dimensions", () => {
		const cases: [unknown, number | undefined][] = [
			[1200, 1200],
			[0.5, 0.5],
			[1, 1],
			[0, undefined],
			[-10, undefined],
			[Number.NaN, undefined],
			[Number.POSITIVE_INFINITY, undefined],
			["1200", undefined],
			[null, undefined],
		];
		for (const [width, expected] of cases) {
			expect(toImage({ src: "/a.jpg", width })?.width, `[${String(width)}]`).toBe(expected);
		}
	});

	it("validates width and height independently", () => {
		const out = toImage({ src: "/a.jpg", width: 800, height: -1 });
		expect(out?.width).toBe(800);
		expect(out?.height).toBeUndefined();
	});
});
