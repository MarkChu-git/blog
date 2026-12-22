import * as fc from "fast-check";
import { describe, expect, it } from "vite-plus/test";

import { toImage } from "../../src/ui/showcase/media";
import { safeHref } from "../../src/utils/safe-href";
import { resolveBlogSiteIdentity } from "../../src/utils/site-identity";

const MEDIA_PREFIX = "/_emdash/api/media/file/";
const nonEmpty = fc.string({ minLength: 1, maxLength: 20 });
const jsonish = fc.oneof(fc.anything(), fc.constant(null), fc.constant(void 0));

describe("toImage", () => {
	it("never throws on arbitrary values", async () => {
		await fc.assert(
			fc.property(jsonish, (value) => {
				expect(() => toImage(value)).not.toThrow();
			}),
		);
	});

	it("prefers an explicit src over any storage key", async () => {
		await fc.assert(
			fc.property(nonEmpty, nonEmpty, nonEmpty, (src, key, id) => {
				const value = { src, id, meta: { storageKey: key } };
				expect(toImage(value)?.src).toBe(src);
			}),
		);
	});

	it("falls back to the media endpoint keyed by storageKey, then id", async () => {
		await fc.assert(
			fc.property(nonEmpty, nonEmpty, (key, id) => {
				expect(toImage({ meta: { storageKey: key }, id })?.src).toBe(`${MEDIA_PREFIX}${key}`);
				expect(toImage({ id })?.src).toBe(`${MEDIA_PREFIX}${id}`);
			}),
		);
	});

	it("only reports positive finite dimensions", async () => {
		await fc.assert(
			fc.property(fc.double({ noDefaultInfinity: false }), (n) => {
				const out = toImage({ src: "/a.png", width: n, height: n });
				const expected = Number.isFinite(n) && n > 0 ? n : void 0;
				expect([out?.width, out?.height]).toStrictEqual([expected, expected]);
			}),
		);
	});
});

describe("safeHref", () => {
	const bannedScheme = /^(?:javascript|data|vbscript):/u;
	const schemes = ["java", "script:"];
	const dangerous = fc
		.tuple(
			fc.constantFrom(
				schemes.join(""),
				schemes.join("").toUpperCase(),
				"data:text/html,",
				"vbscript:",
			),
			fc.string({ maxLength: 12 }),
		)
		.map(([scheme, rest]) => `${scheme}${rest}`);

	it("never lets a dangerous scheme through, however it is padded", async () => {
		const lead = fc.constantFrom("", " ", "\t", "\n", "\u0000", "\u0001");
		await fc.assert(
			fc.property(dangerous, lead, (href, pad) => {
				// An absent result means the link is dropped, which is safe by definition.
				// oxlint-disable-next-line no-control-regex
				const flat = (safeHref(pad + href) ?? "").replaceAll(/[\u0000-\u0020]/gu, "").toLowerCase();
				expect(flat).not.toMatch(bannedScheme);
			}),
		);
	});
});

describe("resolveBlogSiteIdentity", () => {
	const maybeText = fc.option(nonEmpty, { nil: void 0 });
	const maybeUrl = fc.option(fc.string({ maxLength: 12 }), { nil: void 0 });

	it("always yields a title and tagline, and a logo only when it has a url", async () => {
		await fc.assert(
			fc.property(maybeText, maybeText, maybeUrl, (title, tagline, url) => {
				const out = resolveBlogSiteIdentity({ title, tagline, logo: { mediaId: "m", url } });
				expect(out.siteTitle).toBe(title ?? "Mark’s Blog");
				expect(out.siteTagline).toBe(tagline ?? "Thoughts, stories, and ideas.");
				expect(out.siteLogo === null).toBe(!url);
			}),
		);
	});
});
