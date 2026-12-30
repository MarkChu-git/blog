const isDark = () => {
	const { theme: chosen } = document.documentElement.dataset;
	return chosen === "dark" || (!chosen && matchMedia("(prefers-color-scheme: dark)").matches);
};

/** The address of what another site shows here, in the theme of this page. */
export const dressed = (address: string) =>
	address.replace("{theme}", isDark() ? "dark" : "light").replace("{dark}", isDark() ? "1" : "0");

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
