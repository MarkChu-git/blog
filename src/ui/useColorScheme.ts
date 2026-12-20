import { useEffect, useState } from "react";

export type ColorScheme = "light" | "dark";

function read(): ColorScheme {
	const explicit = document.documentElement.dataset.theme;
	if (explicit === "light" || explicit === "dark") {
		return explicit;
	}
	return globalThis.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

/**
 * The scheme the page is actually showing: the explicit <html data-theme> choice, else the OS
 * preference. For JS-driven visuals (WebGL) that cannot read CSS light-dark(). Starts as `initial`
 * so SSR and hydration agree.
 */
export function useColorScheme(initial: ColorScheme = "dark"): ColorScheme {
	const [scheme, setScheme] = useState<ColorScheme>(initial);
	useEffect(() => {
		const update = () => {
			setScheme(read());
		};
		update();
		const attrs = new MutationObserver(update);
		attrs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
		const media = globalThis.matchMedia("(prefers-color-scheme: light)");
		media.addEventListener("change", update);
		return () => {
			attrs.disconnect();
			media.removeEventListener("change", update);
		};
	}, []);
	return scheme;
}
