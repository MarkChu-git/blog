// A record that is played by the player of its own site (src/components/Song.astro). The player says
// when it plays, and the record turns for as long. blocks.ts brings this to the pages that have one.

interface Said {
	type?: string;
	method?: string;
	action?: string;
	mixcloud?: string;
	payload?: { isPaused?: boolean };
	data?: { eventName?: string };
}

function read(message: unknown): Said {
	try {
		const said: unknown = typeof message === "string" ? JSON.parse(message) : message;
		return typeof said === "object" && said !== null ? said : {};
	} catch {
		return {};
	}
}

/** Whether something plays, if that is what the message says. */
export function playsIn(message: unknown): boolean | undefined {
	const { type, method, action, payload, data } = read(message);
	// Spotify
	if (type === "playback_update" && typeof payload?.isPaused === "boolean") {
		return !payload.isPaused;
	}
	// SoundCloud, Deezer, Mixcloud
	const what = method ?? action ?? (type === "event" ? data?.eventName : undefined);
	if (what === "play") {
		return true;
	}
	return ["pause", "finish", "ended"].includes(what ?? "") ? false : undefined;
}

/** What to say to a player that says it is ready: to begin, or to tell when it does. */
export function answersTo(message: unknown): unknown[] {
	const { type, method, mixcloud } = read(message);
	if (method === "ready") {
		return ["play", "pause", "finish"].map((value) =>
			JSON.stringify({ method: "addEventListener", value }),
		);
	}
	// Spotify has no address that begins by itself.
	return type === "ready" && !mixcloud ? [{ command: "play" }] : [];
}

function hear({ source, data, origin }: MessageEvent) {
	for (const deck of document.querySelectorAll<HTMLElement>("details.song[open]")) {
		const player = deck.querySelector("iframe")?.contentWindow;
		if (player && player === source) {
			for (const answer of answersTo(data)) {
				player.postMessage(answer, origin);
			}
			const plays = playsIn(data);
			if (plays !== undefined) {
				deck.toggleAttribute("data-playing", plays);
			}
		}
	}
}

/** What is closed is silent: a frame plays on where nobody sees it, and a new one waits. */
function stop({ target }: Event) {
	if (target instanceof HTMLDetailsElement && !target.open) {
		const frame = target.querySelector("iframe");
		const card = frame?.previousElementSibling;
		if (card instanceof HTMLAnchorElement) {
			card.hidden = false;
		}
		frame?.replaceWith(frame.cloneNode());
		delete target.dataset.playing;
	}
}

export function workDecks(page: HTMLElement, gone: AbortSignal): void {
	addEventListener("message", hear, { signal: gone });
	for (const one of page.querySelectorAll("details:has(> iframe, > [data-player])")) {
		one.addEventListener("toggle", stop);
	}
}
