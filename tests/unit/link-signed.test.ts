import { describe, expect, it, vi } from "vite-plus/test";

import { linkPicture, readPicture } from "../../src/link/picture";
import { postAddress, readPost } from "../../src/link/post";
import { isSigned, sign } from "../../src/link/signed";

const SRC = "https://example.com/a.jpg?b=1&c=2";
const asked = (address: string) => new URL(address, "https://blog.test").searchParams;

describe("the picture of a link, through this site", () => {
	it("is what was written, in each of its sizes", async () => {
		const { src, srcSet } = await linkPicture(SRC);
		const all = [src, ...srcSet.split(", ").map((one) => one.split(" ")[0] ?? "")];
		expect(all).toHaveLength(4);
		const read = await Promise.all(all.map((address) => readPicture(asked(address))));
		expect(read.map((one) => one?.src)).toStrictEqual([SRC, SRC, SRC, SRC]);
	});

	it("is nobody's else: not for another picture, another size or without a signature", async () => {
		const { src } = await linkPicture(SRC);
		const changes: [string, string][] = [
			["src", "https://example.com/other.jpg"],
			["w", "4000"],
			["sign", "0".repeat(64)],
			["sign", "short"],
			["sign", ""],
		];
		for (const [name, value] of changes) {
			const query = asked(src);
			query.set(name, value);
			// oxlint-disable-next-line no-await-in-loop -- one after the other says which one it was
			await expect(readPicture(query)).resolves.toBeNull();
		}
	});

	it.each(["file:///etc/passwd", "data:,https://example.com/a.jpg", "", "ftp://example.com/a.jpg"])(
		"is only ever fetched from the web, not from %j",
		async (address) => {
			const { src } = await linkPicture(address);
			await expect(readPicture(asked(src))).resolves.toBeNull();
		},
	);

	it("may lie at a site without encryption", async () => {
		const { src } = await linkPicture("http://example.com/a.jpg");
		await expect(readPicture(asked(src))).resolves.toStrictEqual({
			src: "http://example.com/a.jpg",
			width: 800,
		});
	});

	it("is at one address of this site, once for each width", async () => {
		const { src, srcSet } = await linkPicture(SRC);
		expect(new URL(src, "https://blog.test").pathname).toBe("/og/link.webp");
		expect(srcSet.split(", ").map((one) => one.split(" ")[1])).toStrictEqual([
			"400w",
			"800w",
			"1360w",
		]);
	});
});

describe("the page of a post", () => {
	const POST = "https://social.example/@somebody/1";

	it("is for the post it was written for, and in the theme of its reader", async () => {
		const address = await postAddress(POST);
		expect(address).toMatch(/^\/embed\/post\?.*&theme=\{theme\}$/u);
		const read = await readPost(asked(address));
		expect(read?.href).toBe(POST);
	});

	it("is for no other post, no other page and no signature of something else", async () => {
		const other = asked(await postAddress(POST));
		other.set("url", "https://elsewhere.example/@somebody/1");
		await expect(readPost(other)).resolves.toBeUndefined();
		await expect(
			readPost(asked(await postAddress("https://example.com/a"))),
		).resolves.toBeUndefined();
		const { src } = await linkPicture(POST);
		const picture = new URLSearchParams({ url: POST, sign: asked(src).get("sign") ?? "" });
		await expect(readPost(picture)).resolves.toBeUndefined();
	});
});

describe("a signature", () => {
	const URL_OF_POST = "https://social.example/@somebody/1";

	it("opens nothing if it does not say what it is for", async () => {
		const nothing = await sign("", URL_OF_POST);
		const query = new URLSearchParams({
			url: URL_OF_POST,
			src: URL_OF_POST,
			w: "800",
			sign: nothing,
		});
		await expect(readPost(query)).resolves.toBeUndefined();
		await expect(readPicture(query)).resolves.toBeNull();
	});

	it("is asked for, and so is what it is for", async () => {
		await expect(readPost(new URLSearchParams())).resolves.toBeUndefined();
		await expect(readPicture(new URLSearchParams())).resolves.toBeNull();
		await expect(readPicture(new URLSearchParams({ w: "800" }))).resolves.toBeNull();
	});

	it("is only good as it was written, with nothing behind it", async () => {
		const good = await sign("a", "b");
		await expect(isSigned("a", "b", good)).resolves.toBe(true);
		for (const changed of [`${good}zz`, `${good}00`, `${good}-${good}`, ` ${good}`, "", null]) {
			// oxlint-disable-next-line no-await-in-loop -- one after the other says which one it was
			await expect(isSigned("a", "b", changed), String(changed)).resolves.toBe(false);
		}
	});

	it("is made with a key that cannot be read out again", async () => {
		const made = vi.spyOn(crypto.subtle, "importKey");
		await sign("a", "b");
		const key: unknown = await made.mock.results[0]?.value;
		made.mockRestore();
		expect(key).toHaveProperty("extractable", false);
	});
});
