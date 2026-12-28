import { describe, expect, it } from "vite-plus/test";

import { linkPicture, readPicture } from "../../src/link/picture";
import { postAddress, readPost } from "../../src/link/post";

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

	it("is only ever fetched from the web", async () => {
		const { src } = await linkPicture("file:///etc/passwd");
		await expect(readPicture(asked(src))).resolves.toBeNull();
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
