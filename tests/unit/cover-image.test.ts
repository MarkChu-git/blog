import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { coverImage, HERO, loadingOf, WIDE, wholeImage } from "../../src/utils/cover-image";

interface Asked {
	src: string;
	width: number;
	height: number;
	widths: number[];
}

const service = vi.hoisted(() => ({
	getImage: vi.fn<(asked: Asked) => Promise<unknown>>(),
	inferRemoteSize: vi.fn<(src: string) => Promise<unknown>>(),
}));
vi.mock(import("astro:assets"), () => ({
	// Only what the module reads of the result is made up.
	getImage: (asked: object) => service.getImage(asked as Asked) as Promise<never>,
	inferRemoteSize: (src: string) => service.inferRemoteSize(src) as Promise<never>,
}));

const PHOTO = { src: "https://ink.test/media/a.jpg", alt: "A" };
const asked = () => service.getImage.mock.calls[0]?.[0];

beforeEach(() => {
	service.getImage.mockReset();
	service.getImage.mockResolvedValue({ src: "/_image?a", srcSet: { attribute: "/_image?a 176w" } });
	service.inferRemoteSize.mockReset().mockResolvedValue({ width: 3000, height: 2000 });
});

describe("a picture in the shape a list shows it in", () => {
	it("comes in every size a list needs, as WebP, without a look at the file", async () => {
		await expect(coverImage(PHOTO)).resolves.toStrictEqual({
			src: "/_image?a",
			alt: "A",
			srcSet: "/_image?a 176w",
			width: 1200,
			height: 800,
		});
		expect(service.getImage).toHaveBeenCalledExactlyOnceWith({
			src: PHOTO.src,
			width: 1200,
			height: 800,
			widths: [176, 352, 704, 1200],
			fit: "cover",
			format: "webp",
		});
		expect(service.inferRemoteSize).not.toHaveBeenCalled();
	});

	it("can have another shape and other sizes", async () => {
		await coverImage(PHOTO, WIDE, HERO);
		expect(asked()).toMatchObject({ width: 1200, height: 600, widths: [704, 1200, 1800, 2400] });
		service.getImage.mockClear();
		await coverImage(PHOTO, 1, [72, 144]);
		expect(asked()).toMatchObject({ width: 144, height: 144 });
	});

	it("is nothing without a picture", async () => {
		await expect(coverImage([PHOTO].at(1))).resolves.toBeUndefined();
		expect(service.getImage).not.toHaveBeenCalled();
	});

	it("is the file itself when the service may not read its host and hands it back", async () => {
		service.getImage.mockResolvedValue({ src: PHOTO.src, srcSet: { attribute: "" } });
		await expect(coverImage(PHOTO)).resolves.toStrictEqual(PHOTO);
	});
});

describe("a picture that is shown whole", () => {
	it("keeps its proportions, which are read from the file", async () => {
		await wholeImage(PHOTO, HERO);
		expect(asked()).toMatchObject({ width: 3000, height: 2000, widths: [704, 1200, 1800, 2400] });
	});

	it("is not looked at when its size is known", async () => {
		await wholeImage(PHOTO, undefined, { width: 1600, height: 900 });
		expect(asked()).toMatchObject({ width: 1600, height: 900, widths: [480, 680, 1360] });
		expect(service.inferRemoteSize).not.toHaveBeenCalled();
	});

	it.each([
		[500, [480, 500]],
		[680, [480, 680]],
		[300, [300]],
	])("is never enlarged: %ipx wide it comes in %j", async (width, widths) => {
		await wholeImage(PHOTO, undefined, { width, height: 100 });
		expect(asked()?.widths).toStrictEqual(widths);
	});

	it("is the file itself when it cannot be read or made smaller, with its size where that is known", async () => {
		service.inferRemoteSize.mockRejectedValue(new Error("gone"));
		await expect(wholeImage(PHOTO)).resolves.toStrictEqual(PHOTO);
		const known = { width: 9, height: 9 };
		service.getImage.mockResolvedValue({ src: PHOTO.src, srcSet: { attribute: "" } });
		await expect(wholeImage(PHOTO, undefined, known)).resolves.toStrictEqual({
			...PHOTO,
			...known,
		});
		service.getImage.mockRejectedValue(new Error("no such service"));
		await expect(wholeImage(PHOTO, undefined, known)).resolves.toStrictEqual({
			...PHOTO,
			...known,
		});
	});
});

const sizesIn = (srcSet = "") =>
	srcSet.split(", ").map((one) => {
		const [address, width] = one.split(" ");
		const { searchParams: said } = new URL(address);
		return [width, said.get("w"), said.get("h"), said.get("fit"), said.get("crop")];
	});

describe("a photograph of Unsplash", () => {
	const PHOTO_THERE = "https://images.unsplash.com/photo-1?crop=entropy&w=2000&q=80";

	it.each(["images", "plus"])("is made smaller by %s.unsplash.com, not here", async (host) => {
		const src = PHOTO_THERE.replace("images", host);
		const picture = await coverImage({ src, alt: "A" }, WIDE, [352, 704]);
		expect(service.getImage).not.toHaveBeenCalled();
		expect(picture).toMatchObject({ alt: "A", width: 704, height: 352 });
		expect(picture?.src).toContain(`https://${host}.unsplash.com/photo-1?`);
		expect(sizesIn(picture?.srcSet)).toStrictEqual([
			["352w", "352", "176", "crop", "entropy"],
			["704w", "704", "352", "crop", "entropy"],
		]);
	});

	it("is shown whole in the shape its file has", async () => {
		const picture = await wholeImage({ src: PHOTO_THERE, alt: "A" });
		expect(service.inferRemoteSize).toHaveBeenCalledExactlyOnceWith(PHOTO_THERE);
		expect(picture).toMatchObject({ width: 3000, height: 2000 });
		expect(sizesIn(picture.srcSet).map(([width, , height]) => [width, height])).toStrictEqual([
			["480w", "320"],
			["680w", "453"],
			["1360w", "907"],
		]);
	});

	it("comes smaller too when its file did not answer, in whatever shape it has", async () => {
		service.inferRemoteSize.mockRejectedValue(new Error("gone"));
		const picture = await wholeImage({ src: PHOTO_THERE, alt: "A" });
		expect(picture).toMatchObject({ src: PHOTO_THERE, alt: "A" });
		expect(picture.width).toBeUndefined();
		expect(sizesIn(picture.srcSet)).toStrictEqual([
			["480w", "480", null, null, "entropy"],
			["680w", "680", null, null, "entropy"],
			["1360w", "1360", null, null, "entropy"],
		]);
	});

	it("is as wide as it says, whatever its address asked for before", async () => {
		const src = `${PHOTO_THERE}&fit=crop&h=1000&dpr=2`.replace("w=2000&", "");
		const known = await coverImage({ src, alt: "" }, WIDE, [352]);
		service.inferRemoteSize.mockRejectedValue(new Error("gone"));
		const unknown = await wholeImage({ src, alt: "" }, [480]);
		expect(known?.srcSet).not.toContain("dpr");
		expect(unknown.srcSet).not.toContain("dpr");
		expect(sizesIn(known?.srcSet)).toStrictEqual([["352w", "352", "176", "crop", "entropy"]]);
		expect(sizesIn(unknown.srcSet)).toStrictEqual([["480w", "480", null, "crop", "entropy"]]);
	});

	it("is not looked at when it was cut and says how large it is", async () => {
		const src = `${PHOTO_THERE}&fit=crop&h=1000`;
		await expect(wholeImage({ src, alt: "" })).resolves.toMatchObject({
			width: 2000,
			height: 1000,
		});
		expect(service.inferRemoteSize).not.toHaveBeenCalled();
	});

	it.each([
		`${PHOTO_THERE}&h=1000`,
		`${PHOTO_THERE}&fit=max&h=1000`,
		`${PHOTO_THERE}&fit=crop`,
		"https://images.unsplash.com/photo-1?fit=crop&h=9",
		"https://ink.test/a.jpg?fit=crop&w=20&h=10",
		"https://evil.test/https://images.unsplash.com/a?fit=crop&w=20&h=10",
	])("is looked at when its address does not say: %s", async (src) => {
		await expect(wholeImage({ src, alt: "" })).resolves.toMatchObject({
			width: 3000,
			height: 2000,
		});
		expect(service.inferRemoteSize).toHaveBeenCalledExactlyOnceWith(src);
	});
});

describe("when a picture is fetched", () => {
	it("is at once for the first on a page, and for every other one when it is near", () => {
		const near = { loading: "lazy", decoding: "async" };
		expect(loadingOf(true)).toStrictEqual({
			loading: "eager",
			fetchpriority: "high",
			decoding: "sync",
		});
		expect(loadingOf(false)).toStrictEqual(near);
		expect(loadingOf()).toStrictEqual(near);
	});
});
