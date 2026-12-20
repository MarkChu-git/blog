import { cleanup, configure } from "@testing-library/react";
import { afterEach, vi } from "vite-plus/test";

// jsdom has no top-layer <dialog>: model just enough of it for Astryx's Dialog / CommandPalette.
const dialog = HTMLDialogElement.prototype;
dialog.showModal = function showModal(this: HTMLDialogElement) {
	this.setAttribute("open", "");
};
dialog.show = function show(this: HTMLDialogElement) {
	this.setAttribute("open", "");
};
dialog.close = function close(this: HTMLDialogElement) {
	this.removeAttribute("open");
	this.dispatchEvent(new Event("close"));
};

// jsdom ships no layout observers; the vendored menus only need them to exist. Assigned directly
// (not vi.stubGlobal) so `vi.unstubAllGlobals()` in a test cannot remove them.
// A plain function (not an arrow) so `new` works on it.
function observer() {
	return {
		observe: vi.fn<() => void>(),
		unobserve: vi.fn<() => void>(),
		disconnect: vi.fn<() => void>(),
		takeRecords: () => [],
	};
}
globalThis.ResizeObserver = observer as unknown as typeof ResizeObserver;
globalThis.IntersectionObserver = observer as unknown as typeof IntersectionObserver;

// The first ⌘K lazily imports the palette (and Astryx's dialog), which is slow on a cold transform.
configure({ asyncUtilTimeout: 5000 });

afterEach(() => {
	cleanup();
});
