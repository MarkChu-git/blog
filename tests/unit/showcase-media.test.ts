import { readFileSync } from "node:fs";

import { describe, expect, it } from "vite-plus/test";

import { pageStrings } from "../../src/i18n/page";
import { toImage } from "../../src/ui/showcase/media";

const stageLabels = pageStrings.en.projects.stage;

describe("toImage: no image", () => {
	it("is undefined for anything that is not a usable image object", () => {
		const values: Record<string, unknown> = {
			undefined,
			null: null,
			"a string": "/a.jpg",
			"a number": 3,
			"an empty object": {},
			"an empty src and no key": { src: "" },
			"a numeric id": { id: 12 },
			"an empty id": { id: "" },
			"a non-string storage key": { meta: { storageKey: false } },
		};
		for (const [label, value] of Object.entries(values)) {
			expect(toImage(value), `[${label}]`).toBeUndefined();
		}
	});
});

describe("toImage: resolved images", () => {
	it("returns an explicit src with alt and dimensions", () => {
		expect(
			toImage({ src: "https://cdn.example/a.jpg", alt: "A", width: 640, height: 480 }),
		).toStrictEqual({
			src: "https://cdn.example/a.jpg",
			alt: "A",
			width: 640,
			height: 480,
		});
	});

	it("defaults alt to an empty string", () => {
		expect(toImage({ src: "/a.jpg" })?.alt).toBe("");
		expect(toImage({ src: "/a.jpg", alt: 9 })?.alt).toBe("");
	});

	it("falls back to the media proxy keyed by storage key, then id", () => {
		expect(toImage({ id: "i", meta: { storageKey: "k.jpg" } })?.src).toBe(
			"/_emdash/api/media/file/k.jpg",
		);
		expect(toImage({ id: "i" })?.src).toBe("/_emdash/api/media/file/i");
		expect(toImage({ src: "", id: "i" })?.src).toBe("/_emdash/api/media/file/i");
	});

	it("keeps only numeric dimensions", () => {
		expect(toImage({ src: "/a", width: "640", height: null })).toMatchObject({
			width: undefined,
			height: undefined,
		});
	});
});

describe("stageLabels", () => {
	it("labels every stage", () => {
		expect(stageLabels).toStrictEqual({
			active: "Active",
			maintained: "Maintained",
			archived: "Archived",
			idea: "Idea",
		});
	});

	it("covers every project stage in the seed schema", () => {
		const seed = JSON.parse(readFileSync("seed/seed.json", "utf8")) as {
			collections: {
				slug: string;
				fields: { slug: string; validation?: { options?: string[] } }[];
			}[];
		};
		const stage = seed.collections
			.find((c) => c.slug === "projects")
			?.fields.find((f) => f.slug === "stage");
		expect(Object.keys(stageLabels).toSorted()).toStrictEqual(
			(stage?.validation?.options ?? []).toSorted(),
		);
	});
});
