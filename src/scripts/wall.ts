/**
 * The wall of keys on the home page is lit (gpu.ts) as soon as the page has nothing better to do.
 * Every page carries this, so there is no more of it than that.
 */
const face = document.querySelector<HTMLElement>(".wall-face");
if (face) {
	const start = () => {
		void import("./gpu").then(({ lightWall }) => lightWall(face));
	};
	if ("requestIdleCallback" in globalThis) {
		requestIdleCallback(start, { timeout: 1500 });
	} else {
		setTimeout(start, 300);
	}
}
