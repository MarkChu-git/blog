import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { Deck, read, siteOf } from "../../src/scripts/deck";
import { CHANGED } from "../../src/scripts/page";

const PLAYERS = {
	spotify: "https://open.spotify.com/embed/track/1",
	soundcloud: "https://w.soundcloud.com/player/?url=a",
	mixcloud: "https://player-widget.mixcloud.com/widget/iframe/?feed=a",
	tidal: "https://embed.tidal.com/tracks/1",
};
type Name = keyof typeof PLAYERS;

const update = (payload: object) => ({ type: "playback_update", payload });
const at = (seconds: number, more: object = {}) =>
	update({ isPaused: false, position: seconds * 1000, duration: 30_000, ...more });
const widget = (method: string, value?: object) => JSON.stringify({ widgetId: "a", method, value });
const show = (eventName: string, ...args: number[]) =>
	JSON.stringify({ mixcloud: "playerWidget", type: "event", data: { eventName, args } });

describe("what the player of a site says", () => {
	it.each<[string, Name, unknown, object]>([
		["is ready", "spotify", { type: "ready" }, { isReady: true }],
		[
			"plays",
			"spotify",
			update({ isPaused: false, isBuffering: false, position: 1500, duration: 3000 }),
			{ isPlaying: true, isWaiting: false, at: 1.5, length: 3 },
		],
		["is stopped", "spotify", update({ isPaused: true, duration: 3000 }), { isPlaying: false }],
		[
			"is at its end, though it says that it plays",
			"spotify",
			update({ isPaused: false, position: 3000, duration: 3000 }),
			{ isPlaying: false },
		],
		["is ready", "soundcloud", widget("ready"), { isReady: true }],
		[
			"plays, but not yet",
			"soundcloud",
			widget("play", { currentPosition: 0 }),
			{ isPlaying: true, isWaiting: true },
		],
		[
			"plays",
			"soundcloud",
			widget("play", { currentPosition: 250 }),
			{ isPlaying: true, isWaiting: false, at: 0.25 },
		],
		["is where it is", "soundcloud", widget("playProgress", { currentPosition: 2000 }), { at: 2 }],
		["is as long as it is", "soundcloud", '{"method":"getDuration","value":5000}', { length: 5 }],
		["is at its end", "soundcloud", widget("finish"), { isPlaying: false }],
		["is ready", "mixcloud", '{"mixcloud":"playerWidget","type":"ready"}', { isReady: true }],
		["loads", "mixcloud", show("buffering"), { isPlaying: true, isWaiting: true }],
		["is where it is", "mixcloud", show("progress", 7, 3600), { at: 7, length: 3600 }],
		["is stopped", "mixcloud", show("pause"), { isPlaying: false }],
		["has nothing", "mixcloud", show("error"), { isBroken: true }],
		["has begun", "tidal", '{"activatePlayerId":null}', { isPlaying: true }],
	])("%s (%s)", (_what, name, message, said) => {
		expect(siteOf(PLAYERS[name])?.hear(read(message))).toMatchObject(said);
	});

	it.each(["{", null, "5", '{"height":120}', update({})])("is nothing in %j", (message) => {
		for (const address of Object.values(PLAYERS)) {
			expect(siteOf(address)?.hear(read(message)).at ?? 0).toBe(0);
			expect(siteOf(address)?.hear(read(message)).isBroken ?? false).toBe(false);
		}
	});

	it("is not known of any other site", () => {
		expect(siteOf("https://example.com/")).toBeUndefined();
		expect(siteOf("")).toBeUndefined();
	});
});

describe("a song that another site plays", () => {
	const page = new AbortController();

	function deckOf(name: Name) {
		document.body.innerHTML = `<div><iframe data-src="${PLAYERS[name]}"></iframe></div>`;
		const frame = document.querySelector("iframe");
		const site = siteOf(PLAYERS[name]);
		if (!frame || !site) {
			throw new Error("no player");
		}
		const told: unknown[] = [];
		// The window of another site, of which only this can be used.
		const source = {
			postMessage(message: unknown) {
				told.push(message);
			},
		};
		Object.defineProperty(frame, "contentWindow", { value: source });
		const heard: string[] = [];
		const deck = new Deck(frame, site, page.signal);
		for (const event of ["play", "playing", "pause", "error"]) {
			deck.addEventListener(event, () => {
				heard.push(event);
			});
		}
		const says = (data: unknown) => {
			const message = new MessageEvent("message", { data });
			Object.defineProperty(message, "source", { value: source });
			dispatchEvent(message);
		};
		return { deck, frame, told, heard, says };
	}

	beforeEach(() => {
		vi.useFakeTimers({
			toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "performance"],
		});
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it("asks for its player when it is played, and tells it so once it is there", async () => {
		const { deck, frame, told, heard, says } = deckOf("spotify");
		expect(frame.hasAttribute("src")).toBe(false);
		await deck.play();
		expect(frame.getAttribute("src")).toBe(PLAYERS.spotify);
		// The key says so at once, and that there is nothing to hear yet.
		expect([deck.paused, deck.readyState]).toStrictEqual([false, 0]);
		expect(told).toStrictEqual([]);
		says({ type: "ready" });
		expect(told).toStrictEqual([{ command: "play" }]);
		says(at(0, { isBuffering: true }));
		expect(deck.readyState).toBe(0);
		says(at(0));
		expect(deck.readyState).toBe(4);
		expect([deck.duration, heard.at(-1)]).toStrictEqual([30, "playing"]);
	});

	it("only fetches it when somebody seems about to", () => {
		const { deck, told, says } = deckOf("spotify");
		deck.load();
		says({ type: "ready" });
		expect(told).toStrictEqual([]);
		expect(deck.paused).toBe(true);
	});

	it("goes on where it was stopped, and between two words of its player", async () => {
		const { deck, told, says } = deckOf("spotify");
		await deck.play();
		says({ type: "ready" });
		says(at(4));
		vi.advanceTimersByTime(500);
		expect(deck.currentTime).toBeCloseTo(4.5);
		deck.pause();
		vi.advanceTimersByTime(5000);
		expect(deck.currentTime).toBeCloseTo(4.5);
		await deck.play();
		expect(told).toStrictEqual([{ command: "play" }, { command: "pause" }, { command: "resume" }]);
	});

	it("does not begin when it was stopped on its way", async () => {
		const { deck, told, says } = deckOf("spotify");
		await deck.play();
		says({ type: "ready" });
		deck.pause();
		says(at(0));
		expect(deck.paused).toBe(true);
		expect(told.at(-1)).toStrictEqual({ command: "pause" });
	});

	it("goes on by itself with the next song of an album", async () => {
		const { deck, heard, says } = deckOf("spotify");
		await deck.play();
		says({ type: "ready" });
		says(at(29));
		says(at(30));
		expect(deck.paused).toBe(true);
		says(at(0));
		expect(deck.paused).toBe(false);
		expect(heard).toStrictEqual(["play", "playing", "pause", "play", "playing"]);
	});

	it("stands where the line was let go, whatever is still said of before", async () => {
		const { deck, told, says } = deckOf("spotify");
		await deck.play();
		says({ type: "ready" });
		says(at(2));
		deck.currentTime = 10;
		deck.currentTime = 20;
		vi.advanceTimersByTime(200);
		expect(told.slice(1)).toStrictEqual([{ command: "seek", timestamp: 20 }]);
		says(at(3));
		expect(deck.currentTime).toBeGreaterThanOrEqual(20);
		vi.advanceTimersByTime(2000);
		says(at(22));
		expect(deck.currentTime).toBeCloseTo(22);
	});

	it("asks one that does not say when it is ready until it plays", async () => {
		const { deck, frame, told, says } = deckOf("tidal");
		await deck.play();
		frame.dispatchEvent(new Event("load"));
		vi.advanceTimersByTime(1100);
		expect(told).toHaveLength(3);
		says('{"activatePlayerId":null}');
		vi.advanceTimersByTime(3000);
		expect(told).toHaveLength(3);
		expect([deck.paused, deck.readyState]).toStrictEqual([false, 4]);
	});

	it("can be pressed again when the browser kept it silent, and then says that it is", async () => {
		const { deck, frame, heard, says } = deckOf("soundcloud");
		await deck.play();
		says(widget("ready"));
		vi.advanceTimersByTime(7000);
		expect(heard).toStrictEqual(["play", "pause"]);
		await deck.play();
		vi.advanceTimersByTime(7000);
		expect(heard.at(-1)).toBe("error");
		expect(frame.hasAttribute("src")).toBe(false);
	});

	it("can be pressed again at once when its player says that it was stopped", async () => {
		const { deck, told, heard, says } = deckOf("spotify");
		await deck.play();
		says({ type: "ready" });
		// What it says of before it was told to play is not about this.
		says(update({ isPaused: true }));
		expect(deck.paused).toBe(false);
		says(at(0, { isBuffering: true }));
		says(update({ isPaused: true }));
		expect(heard).toStrictEqual(["play", "pause"]);
		await deck.play();
		expect(told.at(-1)).toStrictEqual({ command: "resume" });
		says(at(0));
		expect(heard.at(-1)).toBe("playing");
	});

	it("says that it is silent when its site does not answer, or has nothing", async () => {
		const away = deckOf("mixcloud");
		await away.deck.play();
		vi.advanceTimersByTime(13_000);
		expect(away.deck.error).not.toBeNull();
		const gone = deckOf("mixcloud");
		await gone.deck.play();
		gone.says(show("error"));
		expect(gone.heard.at(-1)).toBe("error");
	});

	it("ends with its page", async () => {
		const { deck, frame, says } = deckOf("spotify");
		await deck.play();
		says({ type: "ready" });
		says(at(3));
		document.dispatchEvent(new Event(CHANGED));
		expect(deck.paused).toBe(false);
		frame.parentElement?.remove();
		document.dispatchEvent(new Event(CHANGED));
		expect([deck.paused, deck.currentTime]).toStrictEqual([true, 0]);
		expect(frame.hasAttribute("src")).toBe(false);
	});
});
