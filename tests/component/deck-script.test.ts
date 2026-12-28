import { describe, expect, it } from "vite-plus/test";

import { answersTo, playsIn } from "../../src/scripts/deck";

describe("whether a record is played", () => {
	it.each([
		["Spotify", { type: "playback_update", payload: { isPaused: false } }, true],
		["Spotify, paused", { type: "playback_update", payload: { isPaused: true } }, false],
		["SoundCloud", JSON.stringify({ widgetId: "a", method: "play", value: {} }), true],
		["SoundCloud, at the end", JSON.stringify({ method: "finish" }), false],
		["Deezer", { action: "pause" }, false],
		[
			"Mixcloud",
			JSON.stringify({ mixcloud: "playerWidget", type: "event", data: { eventName: "play" } }),
			true,
		],
	])("%s", (_site, message, plays) => {
		expect(playsIn(message)).toBe(plays);
	});

	it.each([
		["no JSON", "{"],
		["nothing", null],
		["a number", "5"],
		["how far it is", JSON.stringify({ method: "playProgress", value: {} })],
		["an update without a state", { type: "playback_update" }],
	])("is not in %s", (_what, message) => {
		expect(playsIn(message)).toBeUndefined();
		expect(answersTo(message)).toStrictEqual([]);
	});

	it("begins at Spotify, and is told by SoundCloud, when they are ready", () => {
		expect(answersTo({ type: "ready" })).toStrictEqual([{ command: "play" }]);
		expect(answersTo(JSON.stringify({ method: "ready" }))).toHaveLength(3);
		expect(answersTo({ type: "ready", mixcloud: "playerWidget" })).toStrictEqual([]);
	});
});
