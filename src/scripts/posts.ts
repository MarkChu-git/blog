// A post on another site, as that site shows it to others (src/components/LinkFace.astro). It is
// fetched when somebody comes near, and takes the place of the quotation once it is there: it says so
// by telling how tall it is. blocks.ts brings this to the pages that have one.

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
		// Mastodon and Telegram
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
	const { post = "", postTitle = "" } = figure.dataset;
	const frame = document.createElement("iframe");
	frame.className = "embed-player";
	frame.title = postTitle;
	frame.setAttribute(
		"sandbox",
		"allow-forms allow-popups allow-popups-to-escape-sandbox allow-same-origin allow-scripts",
	);
	frame.referrerPolicy = "strict-origin-when-cross-origin";
	// Some say how tall their window is when that is more than they need.
	frame.style.height = "80px";
	frame.setAttribute("scrolling", "no");
	frame.src = dressed(post);
	frame.addEventListener("load", () => {
		// Mastodon says it only when it is asked.
		frame.contentWindow?.postMessage({ type: "setHeight", id: 1 }, "*");
	});
	addEventListener("message", ({ source, data }) => {
		const height = source === frame.contentWindow ? heightIn(data) : undefined;
		if (height !== undefined) {
			frame.style.height = `${height}px`;
			figure.dataset.postHere = "";
		}
	});
	if (dressed(post) !== post) {
		const wear = () => {
			if (frame.src !== dressed(post)) {
				frame.src = dressed(post);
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
	const near = new IntersectionObserver(
		(entries) => {
			for (const { isIntersecting, target } of entries) {
				if (isIntersecting) {
					near.unobserve(target);
					bring(target as HTMLElement);
				}
			}
		},
		{ rootMargin: "800px" },
	);
	// In the ring of the home page all thoughts lie in one place, so they would all be near.
	for (const figure of document.querySelectorAll<HTMLElement>("[data-post]")) {
		if (!figure.closest("[data-focus]")) {
			near.observe(figure);
		}
	}
}
