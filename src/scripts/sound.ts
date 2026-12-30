// The player of a sound in a text (src/components/Sound.astro). blocks.ts brings it to the pages
// that have one.

/** Seconds as a clock says them: 0:04, 12:30. */
export const clock = (seconds: number): string => {
	const whole = Number.isFinite(seconds) ? Math.floor(seconds) : 0;
	return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
};

function work(panel: HTMLElement) {
	const audio = panel.querySelector("audio");
	const key = panel.querySelector("button");
	const way = panel.querySelector("input");
	const time = panel.querySelector("[data-time]");
	if (!audio || !key || !way || !time) {
		return;
	}
	const show = () => {
		// How long it is comes a moment after the sound itself.
		const length = Number.isFinite(audio.duration) ? audio.duration : 0;
		const part = length > 0 ? audio.currentTime / length : 0;
		way.value = String(part);
		way.style.setProperty("--p", String(part));
		way.setAttribute("aria-valuetext", `${clock(audio.currentTime)} / ${clock(length)}`);
		time.textContent = clock(audio.currentTime > 0 ? audio.currentTime : length);
		panel.toggleAttribute("data-playing", !audio.paused);
		panel.toggleAttribute("data-begun", length > 0);
		key.setAttribute("aria-label", (audio.paused ? key.dataset.play : key.dataset.pause) ?? "");
	};
	let next = 0;
	/** The events of a sound come four times a second, which is a line that jumps. */
	const follow = () => {
		// Stopped and begun again before the next frame, it would be followed twice.
		cancelAnimationFrame(next);
		show();
		if (!audio.paused) {
			next = requestAnimationFrame(follow);
		}
	};
	key.addEventListener("click", () => {
		if (audio.paused) {
			// Somebody may stop it before it has begun, which is no mistake.
			audio.play().catch(show);
		} else {
			audio.pause();
		}
	});
	way.addEventListener("input", () => {
		if (Number.isFinite(audio.duration)) {
			audio.currentTime = Number(way.value) * audio.duration;
			show();
		}
	});
	audio.addEventListener("play", follow);
	// A song may be paid for, or not be for this country (Song.astro).
	const fail = () => {
		panel.dataset.silent = "";
		if (document.activeElement === key) {
			panel.querySelector<HTMLElement>("[data-elsewhere]")?.focus();
		}
		key.disabled = true;
	};
	audio.addEventListener("error", fail);
	for (const name of ["pause", "ended", "seeked", "loadedmetadata", "durationchange"]) {
		audio.addEventListener(name, show);
	}
	audio.controls = false;
	panel.dataset.ready = "";
	show();
	// It may have failed before this script was here to hear it.
	if (audio.error) {
		fail();
	}
}

export function workSounds(): void {
	for (const panel of document.querySelectorAll<HTMLElement>(".sound:not([data-ready])")) {
		work(panel);
	}
}
