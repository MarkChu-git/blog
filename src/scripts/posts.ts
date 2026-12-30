// A post on another site, as that site shows it to others (src/components/LinkFace.astro). It takes
// the place of the quotation once it is there: it says so by telling how tall it is. blocks.ts brings
// this to the pages that have one.

type Said = Record<string, unknown>;

const inside = (said: unknown, key: string): unknown =>
	typeof said === "object" && said !== null ? (said as Said)[key] : undefined;

/** How tall a post says it is. There are as many ways to say that as there are sites. */
export function heightIn(message: unknown): number | undefined {
	let said = message;
	if (typeof message === "string") {
		try {
			said = JSON.parse(message) as unknown;
		} catch {
			return undefined;
		}
	}
	const parts = inside(inside(said, "twttr.embed"), "params");
	const tweet: unknown = Array.isArray(parts) ? parts[0] : undefined;
	const height = [
		// Threads
		said,
		// Telegram, and the posts drawn here
		inside(said, "height"),
		// Instagram
		inside(inside(said, "details"), "height"),
		// X
		inside(tweet, "height"),
		// Reddit
		inside(said, "type") === "resize.embed" ? inside(said, "data") : undefined,
	].find((one) => typeof one === "number");
	// A post that is not there says that it is nothing tall.
	return typeof height === "number" && height > 60 && height < 5000 ? Math.ceil(height) : undefined;
}

const isDark = () => {
	const { theme: chosen } = document.documentElement.dataset;
	return chosen === "dark" || (!chosen && matchMedia("(prefers-color-scheme: dark)").matches);
};

const dressed = (address: string) =>
	address.replace("{theme}", isDark() ? "dark" : "light").replace("{dark}", isDark() ? "1" : "0");

function bring(figure: HTMLElement) {
	const { post = "", postTitle = "", postClass = "" } = figure.dataset;
	const frame = document.createElement("iframe");
	frame.className = postClass;
	frame.title = postTitle;
	// The browser waits until somebody is near, and lets the page itself go first.
	frame.loading = "lazy";
	frame.setAttribute("fetchpriority", "low");
	frame.setAttribute(
		"sandbox",
		"allow-forms allow-popups allow-popups-to-escape-sandbox allow-same-origin allow-scripts",
	);
	frame.referrerPolicy = "strict-origin-when-cross-origin";
	// Some say how tall their window is when that is more than they need.
	frame.style.height = "80px";
	frame.setAttribute("scrolling", "no");
	// It lies unseen over the quotation, whose link is to be pressed until then.
	frame.inert = true;
	frame.src = dressed(post);
	addEventListener("message", ({ source, data }) => {
		const height = source === frame.contentWindow ? heightIn(data) : undefined;
		if (height !== undefined) {
			frame.style.height = `${height}px`;
			figure.dataset.postHere = "";
			frame.inert = false;
		}
	});
	if (dressed(post) !== post) {
		const wear = () => {
			const src = dressed(post);
			if (frame.getAttribute("src") !== src) {
				frame.src = src;
			}
		};
		new MutationObserver(wear).observe(document.documentElement, {
			attributeFilter: ["data-theme"],
		});
		globalThis.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", wear);
	}
	figure.appendChild(frame);
}

export function bringPosts(): void {
	for (const figure of document.querySelectorAll<HTMLElement>("[data-post]")) {
		// In the ring of the home page all thoughts lie in one place, so they would all be near.
		if (!figure.closest("[data-focus]")) {
			bring(figure);
		}
	}
}
