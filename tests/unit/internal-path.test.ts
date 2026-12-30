import { describe, expect, it } from "vite-plus/test";

import { isFollowableHref, isInternalPath } from "../../src/features/palette/internal-path";

/** Built from parts so the literal scheme never appears in source. */
const script = ["java", "script:"].join("");

describe("isInternalPath", () => {
	it("accepts site-relative paths", () => {
		for (const value of [
			"/",
			"/posts",
			"/posts/a-post?x=1#top",
			"/search?q=a//b",
			"/search?q=a b",
		]) {
			expect(isInternalPath(value), `[${value}]`).toBe(true);
		}
	});

	it("rejects other origins, protocol-relative URLs, other schemes and bare paths", () => {
		const rejected = [
			"",
			"posts/a",
			"./posts",
			"https://example.com/",
			"//evil.test/",
			String.raw`/\evil.test/`,
			`${script}alert(1)`,
			` ${script}alert(1)`,
			"data:text/html,x",
			"#top",
			"/\t/evil.test",
			"/\n/evil.test",
			"/\r/evil.test",
			"/\u0000",
			"/\u007F",
		];
		for (const value of rejected) {
			expect(isInternalPath(value), `[${value}]`).toBe(false);
		}
	});
});

describe("isFollowableHref", () => {
	it("accepts site paths and absolute http(s) URLs", () => {
		for (const value of ["/posts", "/", "https://example.com/a?b=1", "http://example.com"]) {
			expect(isFollowableHref(value), `[${value}]`).toBe(true);
		}
	});

	it("refuses script, data and file URLs, protocol-relative URLs and junk", () => {
		const refused = [
			`${script}alert(1)`,
			`${script.toUpperCase()}alert(1)`,
			`\t${script}alert(1)`,
			"data:text/html,x",
			"file:///etc/passwd",
			"//evil.test/",
			String.raw`/\evil.test/`,
			"mailto:a@b.test",
			"",
			"posts",
		];
		for (const value of refused) {
			expect(isFollowableHref(value), `[${value}]`).toBe(false);
		}
	});
});
