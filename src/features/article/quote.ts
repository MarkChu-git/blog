/**
 * Select a passage in an article and a small button offers a link that opens the page right there,
 * with the passage highlighted (a URL text fragment, `#:~:text=`; browsers without support just
 * open the page). For mouse and keyboard selections only: on touch the system's own menu sits
 * there.
 */
import { words as dictionary } from "../../i18n/scripts";
import { onPage } from "../../scripts/page";

const MIN = 12;
/** Longer selections, and ones across blocks, are addressed by their first and last words. */
const WHOLE = 120;
const EDGE_WORDS = 5;

const encode = (text: string) => encodeURIComponent(text).replaceAll("-", "%2D");

/** The text-fragment URL for a selected passage. */
export function passageUrl(base: string, selected: string): string {
	const text = selected.replaceAll(/\s+/gu, " ").trim();
	const words = text.split(" ");
	const spansBlocks = /\n/u.test(selected.trim());
	const url = base.replace(/#.*$/u, "");
	if ((text.length <= WHOLE && !spansBlocks) || words.length < EDGE_WORDS * 2) {
		return `${url}#:~:text=${encode(text)}`;
	}
	const start = words.slice(0, EDGE_WORDS).join(" ");
	const end = words.slice(-EDGE_WORDS).join(" ");
	return `${url}#:~:text=${encode(start)},${encode(end)}`;
}

function setup() {
	const label = dictionary();
	const button = document.createElement("button");
	button.type = "button";
	button.className = "quote-link";
	button.textContent = label.passage;
	button.hidden = true;
	document.body.appendChild(button);

	const hide = () => {
		button.hidden = true;
	};

	const offer = () => {
		const selection = getSelection();
		const text = selection?.toString() ?? "";
		if (!selection || selection.rangeCount === 0 || text.trim().length < MIN) {
			hide();
			return;
		}
		const range = selection.getRangeAt(0);
		const node = range.commonAncestorContainer;
		const element = node instanceof Element ? node : node.parentElement;
		if (!element?.closest(".prose") || element.closest("pre, [contenteditable]")) {
			hide();
			return;
		}
		button.textContent = label.passage;
		button.hidden = false;
		const box = range.getBoundingClientRect();
		const left = Math.min(
			Math.max(8, box.left + box.width / 2 - button.offsetWidth / 2),
			document.documentElement.clientWidth - button.offsetWidth - 8,
		);
		const above = box.top - button.offsetHeight - 10;
		const top = above > 8 ? above : box.bottom + 10;
		button.style.transform = `translate(${Math.round(left + scrollX)}px, ${Math.round(top + scrollY)}px)`;
	};

	// Keep the selection while the button is pressed.
	button.addEventListener("pointerdown", (event) => {
		event.preventDefault();
	});
	const copyLink = async () => {
		const url = passageUrl(location.href, getSelection()?.toString() ?? "");
		try {
			await navigator.clipboard.writeText(url);
			button.textContent = label.linkCopied;
			setTimeout(hide, 1200);
		} catch {
			button.textContent = label.copyFailed;
		}
	};
	button.addEventListener("click", () => {
		void copyLink();
	});
	document.addEventListener("pointerup", (event) => {
		if (event.pointerType === "mouse" && event.target !== button) {
			// The selection is final only after the browser has handled the release.
			setTimeout(offer, 0);
		}
	});
	document.addEventListener("keyup", (event) => {
		if (event.shiftKey || event.key === "Shift") {
			offer();
		}
	});
	document.addEventListener("selectionchange", () => {
		if (getSelection()?.isCollapsed ?? true) {
			hide();
		}
	});
}

let isSetUp = false;
onPage((page) => {
	if (!isSetUp && page.querySelector("article .prose")) {
		isSetUp = true;
		setup();
	}
});
