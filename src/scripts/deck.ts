// A song that is played by the player of its own site (src/components/Song.astro), out of sight:
// what is seen and pressed is the card. To sound.ts it is the same as a sound of the writer's.
// What each site is told, and what it answers, was looked up in its player and tried there.
import { CHANGED } from "./page";

/** What sound.ts needs of a sound. An <audio> has all of it. */
export interface Playable extends EventTarget {
	readonly paused: boolean;
	readonly duration: number;
	readonly readyState: number;
	readonly error: unknown;
	currentTime: number;
	play: () => Promise<void>;
	pause: () => void;
}

/** What a player says of itself, in seconds. */
export interface Said {
	isReady?: boolean;
	isPlaying?: boolean;
	/** It plays, and there is nothing to hear yet. */
	isWaiting?: boolean;
	isBroken?: boolean;
	at?: number;
	length?: number;
}

export interface Site {
	hear: (message: Message) => Said;
	play: (isAgain: boolean) => unknown;
	pause: unknown;
	seek?: (seconds: number) => unknown;
	/** What to say to it when it is ready, before anything else. */
	greet?: unknown[];
	/** It does not say when it is ready, so it is told to play until it does. */
	isSilent?: boolean;
}

interface Message {
	type?: string;
	method?: string;
	activatePlayerId?: unknown;
	value?: { currentPosition?: number; relativePosition?: number } | number | null;
	payload?: { isPaused?: boolean; isBuffering?: boolean; position?: number; duration?: number };
	data?: { eventName?: string; args?: unknown[] };
}

const soundcloud = (method: string, value?: unknown) => JSON.stringify({ method, value });
const mixcloud = (methodName: string, ...args: unknown[]) =>
	JSON.stringify({ type: "method", data: { methodId: 1, methodName, args } });

const SITES: Record<string, Site> = {
	// https://developer.spotify.com/documentation/embeds/references/iframe-api
	"open.spotify.com": {
		hear({ type, payload }) {
			if (type !== "playback_update" || !payload) {
				return { isReady: type === "ready" };
			}
			const { isPaused, isBuffering, position = 0, duration = 0 } = payload;
			// At its end it does not say that it has stopped.
			const isOver = duration > 0 && position >= duration;
			return {
				isPlaying: !isPaused && !isOver,
				isWaiting: isBuffering,
				at: position / 1000,
				length: duration / 1000,
			};
		},
		// "play" begins the song anew.
		play: (isAgain) => ({ command: isAgain ? "resume" : "play" }),
		pause: { command: "pause" },
		seek: (timestamp) => ({ command: "seek", timestamp }),
	},
	// https://developers.soundcloud.com/docs/api/html5-widget
	"w.soundcloud.com": {
		hear({ method = "", value }) {
			if (method === "getDuration" && typeof value === "number") {
				return { length: value / 1000 };
			}
			const place = typeof value === "object" ? value?.currentPosition : undefined;
			const at = place === undefined ? undefined : place / 1000;
			return {
				isReady: method === "ready",
				isBroken: method === "error",
				isPlaying: { play: true, pause: false, finish: false }[method],
				// It says that it plays a moment before it does.
				isWaiting: method === "play" && !at,
				at,
			};
		},
		greet: [
			...["play", "pause", "finish", "playProgress", "error"].map((name) =>
				soundcloud("addEventListener", name),
			),
			soundcloud("getDuration"),
		],
		play: () => soundcloud("play"),
		pause: soundcloud("pause"),
		seek: (seconds) => soundcloud("seekTo", seconds * 1000),
	},
	// https://www.mixcloud.com/developers/widget/
	"player-widget.mixcloud.com": {
		hear({ type, data }) {
			const name = type === "event" ? (data?.eventName ?? "") : "";
			const [at, length] = name === "progress" ? (data?.args ?? []).map(Number) : [];
			return {
				isReady: type === "ready",
				isBroken: name === "error",
				isPlaying: { play: true, buffering: true, pause: false, ended: false }[name],
				isWaiting: name === "buffering",
				at,
				length,
			};
		},
		play: () => mixcloud("play"),
		pause: mixcloud("pause"),
		seek: (seconds) => mixcloud("seek", seconds),
	},
	// https://github.com/tidal-music/embed-player: it says that it has begun, and nothing else.
	"embed.tidal.com": {
		hear: ({ activatePlayerId }) => (activatePlayerId === undefined ? {} : { isPlaying: true }),
		play: () => ({ commandName: "play" }),
		pause: { commandName: "pause" },
		isSilent: true,
	},
};

/** How to talk to the player at an address. */
export const siteOf = (address: string): Site | undefined =>
	URL.canParse(address) ? SITES[new URL(address).hostname] : undefined;

export function read(message: unknown): Message {
	try {
		const said: unknown = typeof message === "string" ? JSON.parse(message) : message;
		return typeof said === "object" && said !== null ? said : {};
	} catch {
		return {};
	}
}

/** For its site to answer at all, and then to be heard. */
const COMES = 12_000;
const BEGINS = 6000;
/** A line is dragged through many places, and only where it is let go is asked for. */
const SETTLES = 150;
/** A player goes on for a moment to say where it was before. */
const ECHO = 1500;

type Timer = ReturnType<typeof setTimeout> | undefined;

export class Deck extends EventTarget implements Playable {
	public paused = true;
	public duration = Number.NaN;
	public error: unknown = null;
	#at = 0;
	/** When it was there. */
	#since = 0;
	#isReady = false;
	#isHeard = false;
	/** It has said that it plays since it was told to. */
	#hasBegun = false;
	#isAgain = false;
	/** Somebody stopped it, so that it goes on is a mistake. An album goes on by itself. */
	#isUnwanted = false;
	/** The browser may let it play only once it is here when the key is pressed (Safari). */
	#hasTried = false;
	#sought = -Infinity;
	#limit: Timer;
	#repeat: Timer;
	#settle: Timer;
	readonly #frame: HTMLIFrameElement;
	readonly #site: Site;

	public constructor(frame: HTMLIFrameElement, site: Site, gone: AbortSignal) {
		super();
		this.#frame = frame;
		this.#site = site;
		addEventListener("message", this.#hear, { signal: gone });
		frame.addEventListener("load", this.#arrive);
		// A page that is left may be kept, and a frame that is not in a page is empty.
		document.addEventListener(
			CHANGED,
			() => {
				if (!frame.isConnected) {
					this.#end();
				}
			},
			{ signal: gone },
		);
		gone.addEventListener("abort", this.#end);
	}

	public get readyState(): number {
		return this.#isHeard ? HTMLMediaElement.HAVE_ENOUGH_DATA : HTMLMediaElement.HAVE_NOTHING;
	}

	/** It says where it is once a second, and the line does not wait for that. */
	public get currentTime(): number {
		const more = this.paused || !this.#isHeard ? 0 : (performance.now() - this.#since) / 1000;
		return Math.min(this.#at + more, this.duration || Infinity);
	}

	public set currentTime(seconds: number) {
		this.#stand(seconds);
		this.#sought = performance.now();
		clearTimeout(this.#settle);
		this.#settle = setTimeout(() => {
			this.#sought = performance.now();
			this.#say(this.#site.seek?.(seconds));
		}, SETTLES);
	}

	/** Brings the player, before the key is pressed if somebody seems about to. */
	public load(): void {
		const { src = "" } = this.#frame.dataset;
		if (!this.#frame.hasAttribute("src")) {
			this.#frame.src = src;
		}
	}

	public play(): Promise<void> {
		this.paused = false;
		this.#isHeard = false;
		this.#hasBegun = false;
		this.#isUnwanted = false;
		this.#tell("play");
		this.load();
		if (this.#isReady) {
			this.#begin();
		} else {
			this.#allow(COMES);
		}
		return Promise.resolve();
	}

	public pause(): void {
		this.#isUnwanted = true;
		this.#stop();
		if (this.#isReady) {
			this.#say(this.#site.pause);
		}
	}

	#tell(name: string) {
		this.dispatchEvent(new Event(name));
	}

	#say(what: unknown) {
		if (what !== undefined) {
			this.#frame.contentWindow?.postMessage(what, new URL(this.#frame.src).origin);
		}
	}

	#stand(seconds: number) {
		this.#at = seconds;
		this.#since = performance.now();
	}

	#allow(time: number) {
		clearTimeout(this.#limit);
		this.#limit = setTimeout(this.#giveUp, time);
	}

	#begin() {
		const say = () => {
			this.#say(this.#site.play(this.#isAgain));
		};
		say();
		this.#allow(BEGINS);
		clearInterval(this.#repeat);
		if (this.#site.isSilent) {
			this.#repeat = setInterval(say, 500);
		}
	}

	#stop() {
		clearTimeout(this.#limit);
		clearInterval(this.#repeat);
		if (!this.paused) {
			this.#stand(this.currentTime);
			this.paused = true;
			this.#tell("pause");
		}
	}

	#ready() {
		if (this.#isReady) {
			return;
		}
		this.#isReady = true;
		for (const word of this.#site.greet ?? []) {
			this.#say(word);
		}
		if (!this.paused) {
			this.#begin();
		}
	}

	readonly #arrive = () => {
		// Without an address it is an empty page.
		if (this.#site.isSilent && this.#frame.hasAttribute("src")) {
			this.#ready();
		}
	};

	readonly #hear = ({ source, data }: MessageEvent) => {
		if (source !== this.#frame.contentWindow || !this.#frame.hasAttribute("src")) {
			return;
		}
		const { isReady, isPlaying, isWaiting, isBroken, at, length } = this.#site.hear(read(data));
		if (isBroken) {
			this.#fail();
			return;
		}
		if (isReady) {
			this.#ready();
		}
		if (length && length !== this.duration) {
			this.duration = length;
			this.#tell("durationchange");
		}
		if (at !== undefined && this.#isNews(at)) {
			this.#stand(at);
		}
		if (isPlaying) {
			this.#follow(!isWaiting);
		} else if (isPlaying === false && this.#isHeard) {
			this.#stop();
		} else if (isPlaying === false && this.#hasBegun && !this.paused) {
			// The browser has stopped it before there was anything to hear.
			this.#giveUp();
		}
	};

	#isNews(at: number): boolean {
		return performance.now() - this.#sought > ECHO || Math.abs(at - this.#at) < 2;
	}

	/** It plays, or will in a moment. */
	#follow(isHeard: boolean) {
		clearInterval(this.#repeat);
		// Stopped while it was on its way, it begins all the same.
		if (this.#isUnwanted) {
			this.#say(this.#site.pause);
			return;
		}
		if (isHeard && !this.#isHeard) {
			this.#stand(this.#at);
		}
		this.#isAgain = true;
		this.#hasBegun = true;
		this.#isHeard = isHeard;
		if (this.paused) {
			this.paused = false;
			this.#tell("play");
		}
		if (isHeard) {
			this.#hasTried = false;
			clearTimeout(this.#limit);
			this.#tell("playing");
		} else {
			this.#allow(COMES);
		}
	}

	readonly #giveUp = () => {
		if (this.#isReady && !this.#hasTried) {
			this.#hasTried = true;
			this.pause();
		} else {
			this.#fail();
		}
	};

	#fail() {
		this.#end();
		this.error = new Error("nothing to hear");
		this.#tell("error");
	}

	/** As it was before anybody pressed the key. */
	readonly #end = () => {
		this.#stop();
		this.#frame.removeAttribute("src");
		this.#isReady = false;
		this.#isHeard = false;
		this.#isAgain = false;
		this.#stand(0);
	};
}
