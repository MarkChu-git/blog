import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { coverImage, HERO } from "../../src/utils/cover-image";

interface Asked {
	src: string;
	width: number;
	height: number;
	widths: number[];
	format: string;
}

const service = vi.hoisted(() => ({ getImage: vi.fn<(asked: Asked) => Promise<unknown>>() }));
vi.mock(import("astro:assets"), () => ({
	// Only what the module reads of the result is made up.
	getImage: (asked: object) => service.getImage(asked as Asked) as Promise<never>,
}));

const PAGE = new URL("https://site.test/posts");
const PHOTO = { src: "/media/a.jpg", alt: "A", width: 2400, height: 1600 };

beforeEach(() => {
	service.getImage.mockReset();
	service.getImage.mockResolvedValue({ src: "/_image?a", srcSet: { attribute: "/_image?a 176w" } });
});

describe("an entry's picture in the sizes it is shown in", () => {
	it("asks for every size a list needs, as WebP, in the picture's own proportions", async () => {
		await expect(coverImage(PHOTO, PAGE)).resolves.toStrictEqual({
			...PHOTO,
			src: "/_image?a",
			srcSet: "/_image?a 176w",
		});
		expect(service.getImage).toHaveBeenCalledExactlyOnceWith({
			src: "https://site.test/media/a.jpg",
			width: 1200,
			height: 800,
			widths: [176, 352, 704, 1200],
			format: "webp",
		});
	});

	it("asks for larger ones at the top of a project's page", async () => {
		await coverImage({ ...PHOTO, width: 3000, height: 2000 }, PAGE, HERO);
		expect(service.getImage.mock.calls[0]?.[0].widths).toStrictEqual([704, 1200, 1800, 2400]);
	});

	it("never enlarges a small picture: its own width is the largest", async () => {
		await coverImage({ ...PHOTO, width: 500, height: 250 }, PAGE);
		expect(service.getImage.mock.calls[0]?.[0]).toMatchObject({
			width: 500,
			height: 250,
			widths: [176, 352, 500],
		});
	});

	it("does not ask for the same width twice", async () => {
		await coverImage({ ...PHOTO, width: 1200, height: 800 }, PAGE);
		expect(service.getImage.mock.calls[0]?.[0].widths).toStrictEqual([176, 352, 704, 1200]);
	});
});

describe("where the uploaded file stays", () => {
	it("is nothing without a picture", async () => {
		await expect(coverImage(null, PAGE)).resolves.toBeUndefined();
		expect(service.getImage).not.toHaveBeenCalled();
	});

	it.each([
		["width", { src: "/a.jpg", alt: "", height: 10 }],
		["height", { src: "/a.jpg", alt: "", width: 10 }],
	])("keeps the file when its %s is not known", async (_, image) => {
		const got = await coverImage(image, PAGE);
		expect(got?.src).toBe("/a.jpg");
		expect(got).not.toHaveProperty("srcSet");
		expect(service.getImage).not.toHaveBeenCalled();
	});

	it("keeps the file when the service may not read its host and hands it back", async () => {
		const image = { ...PHOTO, src: "https://elsewhere.test/a.jpg" };
		service.getImage.mockResolvedValue({ src: image.src, srcSet: { attribute: "" } });
		await expect(coverImage(image, PAGE)).resolves.toStrictEqual(image);
	});

	it("keeps the file when the service fails", async () => {
		service.getImage.mockRejectedValue(new Error("no such service"));
		await expect(coverImage(PHOTO, PAGE)).resolves.toStrictEqual(PHOTO);
	});
});
