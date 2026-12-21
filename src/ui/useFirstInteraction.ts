import { useEffect, useState } from "react";

const EVENTS = ["pointermove", "pointerdown", "keydown", "touchstart", "wheel"] as const;

/** True when the visitor asked for less motion or less data: decoration should stay off. */
function wantsLess(): boolean {
	if (globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches) {
		return true;
	}
	// Navigator.connection is not in the DOM typings (Chromium only).
	const connection: unknown = Reflect.get(navigator, "connection");
	return (
		typeof connection === "object" &&
		connection !== null &&
		Reflect.get(connection, "saveData") === true
	);
}

/**
 * Flips to true after the visitor's first real input (pointer, key, touch, wheel), once the browser
 * is idle. Stays false for people who prefer reduced motion or save-data, and for automated loads
 * that never interact, so costly decoration is never part of the page load.
 */
export function useFirstInteraction(): boolean {
	const [armed, setArmed] = useState(false);
	useEffect(() => {
		if (wantsLess()) {
			return;
		}
		let idle = 0;
		let timer: ReturnType<typeof setTimeout> | undefined;
		const off = () => {
			for (const type of EVENTS) {
				globalThis.removeEventListener(type, onInput);
			}
		};
		const arm = () => {
			setArmed(true);
		};
		function onInput(event: Event) {
			if (!event.isTrusted) {
				return;
			}
			off();
			if ("requestIdleCallback" in globalThis) {
				idle = requestIdleCallback(arm, { timeout: 1500 });
			} else {
				timer = setTimeout(arm, 200);
			}
		}
		for (const type of EVENTS) {
			globalThis.addEventListener(type, onInput, { passive: true });
		}
		return () => {
			off();
			if (idle) {
				cancelIdleCallback(idle);
			}
			clearTimeout(timer);
		};
	}, []);
	return armed;
}
