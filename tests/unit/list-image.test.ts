import { describe, expect, it } from "vite-plus/test";

import { resolveImage } from "../../src/ui/lists/image";

describe("resolveImage: no image", () => {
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
			expect(resolveImage(value), `[${label}]`).toBeUndefined();
		}
	});
});

describe("resolveImage: explicit src", () => {
	it("returns the src with the alt text and no dimensions", () => {
		expect(resolveImage({ src: "https://cdn.example/a.jpg", alt: "A cat" })).toStrictEqual({
			src: "https://cdn.example/a.jpg",
			alt: "A cat",
			width: undefined,
			height: undefined,
		});
	});

	it("prefers the explicit src over a storage key and id", () => {
		const out = resolveImage({ src: "/x.jpg", id: "abc", meta: { storageKey: "key" } });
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
			expect(resolveImage({ src: "/a.jpg", alt })?.alt, `[${String(alt)}]`).toBe(expected);
		}
	});
});

describe("resolveImage: local media endpoint", () => {
	it("keys the endpoint by meta.storageKey first", () => {
		expect(resolveImage({ id: "ULID", meta: { storageKey: "2026/a.jpg" } })?.src).toBe(
			"/_emdash/api/media/file/2026/a.jpg",
		);
	});

	it("falls back to the id", () => {
		expect(resolveImage({ id: "01HZ", alt: "x" })).toMatchObject({
			src: "/_emdash/api/media/file/01HZ",
			alt: "x",
		});
	});

	it("uses the id when src is an empty string", () => {
		expect(resolveImage({ src: "", id: "01HZ" })?.src).toBe("/_emdash/api/media/file/01HZ");
	});

	it("uses the id when the storage key is not a string", () => {
		expect(resolveImage({ id: "01HZ", meta: { storageKey: null } })?.src).toBe(
			"/_emdash/api/media/file/01HZ",
		);
	});
});

describe("resolveImage: dimensions", () => {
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
			expect(resolveImage({ src: "/a.jpg", width })?.width, `[${String(width)}]`).toBe(expected);
		}
	});

	it("validates width and height independently", () => {
		const out = resolveImage({ src: "/a.jpg", width: 800, height: -1 });
		expect(out?.width).toBe(800);
		expect(out?.height).toBeUndefined();
	});
});
