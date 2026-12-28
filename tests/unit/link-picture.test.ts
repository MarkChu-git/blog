import { describe, expect, it } from "vite-plus/test";

import { linkPicture, readPicture } from "../../src/link/picture";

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
