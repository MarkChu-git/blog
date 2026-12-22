/**
 * The wall of keys and the covers of series are lit (gpu.ts) as soon as the page has nothing better
 * to do. Every page carries this, so there is no more of it than that.
 */
const start = () => {
	void import("./gpu").then(({ lightAll }) => {
		lightAll();
	});
};
if (document.querySelector(".wall-face, [data-keycap]")) {
	if ("requestIdleCallback" in globalThis) {
		requestIdleCallback(start, { timeout: 1500 });
	} else {
		setTimeout(start, 300);
	}
}
