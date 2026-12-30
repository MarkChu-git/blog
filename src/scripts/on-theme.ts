/** Calls back when the page goes from one theme to the other, until `gone`. */
export function onTheme(change: () => void, gone: AbortSignal): void {
	const chosen = new MutationObserver(change);
	chosen.observe(document.documentElement, { attributeFilter: ["data-theme"] });
	gone.addEventListener("abort", () => {
		chosen.disconnect();
	});
	globalThis
		.matchMedia("(prefers-color-scheme: dark)")
		.addEventListener("change", change, { signal: gone });
}
