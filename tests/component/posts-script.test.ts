import { describe, expect, it } from "vite-plus/test";

import { heightIn } from "../../src/scripts/posts";
import { clock } from "../../src/scripts/sound";

describe("how tall a post says it is", () => {
	it.each([
		[
			"X",
			{ "twttr.embed": { method: "twttr.private.resize", params: [{ width: 550, height: 225 }] } },
		],
		["Mastodon", { type: "setHeight", id: 1, height: 225 }],
		["Telegram", JSON.stringify({ event: "resize", height: 225 })],
		["Instagram", JSON.stringify({ type: "MEASURE", details: { height: 225 } })],
		["Threads", "225"],
		["Reddit", JSON.stringify({ type: "resize.embed", data: 225 })],
	])("%s", (_site, message) => {
		expect(heightIn(message)).toBe(225);
	});

	it.each([
		["no JSON", "{"],
		["nothing", null],
		["something else", { type: "LOADING" }],
		["a post that is gone", { height: 0 }],
		["more than any post", { height: 1_000_000 }],
		["words", { height: "225" }],
		["empty parts", { "twttr.embed": { params: [] } }],
		["parts of another kind", { "twttr.embed": { params: 5 } }],
	])("says nothing for %s", (_what, message) => {
		expect(heightIn(message)).toBeUndefined();
	});
});

describe("a clock", () => {
	it.each([
		[0, "0:00"],
		[4.9, "0:04"],
		[750, "12:30"],
		[Number.NaN, "0:00"],
		[Number.POSITIVE_INFINITY, "0:00"],
	])("%d is %s", (seconds, said) => {
		expect(clock(seconds)).toBe(said);
	});
});
