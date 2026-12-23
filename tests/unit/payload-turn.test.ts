import { readFileSync } from "node:fs";

import { describe, expect, it } from "vite-plus/test";

import { LEASE, mayWrite } from "../../payload/src/collections/turn";

/** `MayWrite` in turn.dfy, whose terms are written the same way in both languages. */
const proved = /predicate MayWrite\(last: Turn, tab: nat, seen: nat, stored: nat\) \{\n([^}]*)\}/u
	.exec(readFileSync("tests/model/turn.dfy", "utf8"))?.[1]
	.trim();

describe("the rule for saving", () => {
	it("is the one that is proved in turn.dfy", () => {
		expect(proved).toBe("last.tab == tab || seen == last.number || (seen == stored && last.isOld)");
		const few = [0, 1, 2];
		for (const number of few) {
			for (const seen of few) {
				for (const stored of few) {
					for (const tab of ["a", "b"]) {
						for (const isOld of [false, true]) {
							const last = { number, tab: "a", at: 0 };
							const now = isOld ? LEASE + 1 : LEASE;
							expect(mayWrite(last, { tab, seen, stored, now })).toBe(
								last.tab === tab || seen === number || (seen === stored && isOld),
							);
						}
					}
				}
			}
		}
	});
});
