import { standMark } from "../features/masthead/mark";
/**
 * Going from page to page without the browser loading one: only what is between the masthead and
 * the footer changes. The masthead stays the same element, nothing is parsed, laid out or started a
 * second time that is the same on every page, and the pages of the menu are there before anybody
 * asks for them.
 *
 * It is the platform's Navigation API, so the address, the history, the places scrolled to and the
 * browser's own signs of loading are the browser's work. Without it, and whenever something here is
 * not as it should be (another language, a new version of the site, no connection), the browser
 * loads the page as it always has.
 *
 * Not Astro's own router, because it always takes a picture of the page first (a view transition),
 * exchanges the masthead too and leaves nothing of a page to come back to: those are the three
 * things that made it slow.
 */
import { splitLocale } from "../i18n/locale";
import { beginPage, CHANGED, endPage, shownPage, whenIdle, still } from "./page";

/** As long as this a page is taken from memory. Cloudflare has it for longer. */
const FRESH = 5 * 60_000;
/** So many are kept. */
const MOST = 24;
/** So many of the links on the screen are fetched before one of them is pressed. */
const NEAR = 6;
/** A pointer that rests this long on a link may well press it. */
const RESTS = 60;

/** The address without its fragment: what makes it another page. */
const nameOf = ({ pathname, search }: URL | Location) => pathname + search;

type Part = Document | HTMLElement;

/* What is known ------------------------------------------------------ */

interface Page {
	/** As the server sent it. */
	doc: Document;
	/** The page itself, if it was shown before and is kept as it was left. */
	main?: HTMLElement;
}
interface Known {
	since: number;
	page: Promise<Page | null>;
}
const known = new Map<string, Known>();

const SHEET = "link[rel='stylesheet']";
const addressOf = (el: Element) => el.getAttribute("href") ?? "";

/** The same scripts as here: otherwise the site has been deployed since. */
const isThisVersion = (doc: Document) =>
	[...doc.querySelectorAll('body > script[type="module"][src]')].every((script) =>
		document.querySelector(`script[src="${script.getAttribute("src") ?? ""}"]`),
	);

async function ask(name: string, priority: RequestPriority): Promise<Page | null> {
	const answer = await fetch(name, { priority });
	// What has moved shows its new address, and a page that says it is not there is still a page.
	if (answer.redirected || answer.status >= 500) {
		return null;
	}
	if (!answer.headers.get("Content-Type")?.startsWith("text/html")) {
		return null;
	}
	const doc = new DOMParser().parseFromString(await answer.text(), "text/html");
	return doc.querySelector("main") && isThisVersion(doc) ? { doc } : null;
}

function forget(name: string) {
	const old = known.get(name);
	known.delete(name);
	void old?.page.then((page) => {
		if (page?.main) {
			endPage(page.main);
		}
	});
}

const isFresh = ({ since }: Known) => performance.now() - since < FRESH;

function load(
	name: string,
	priority: RequestPriority = "auto",
	since = performance.now(),
): Promise<Page | null> {
	const old = known.get(name);
	if (old && isFresh(old)) {
		return old.page;
	}
	forget(name);
	const page = ask(name, priority).catch(() => null);
	known.set(name, { since, page });
	void page.then((it) => {
		// Whoever asks next may have more luck.
		if (!it && known.get(name)?.page === page) {
			known.delete(name);
		}
	});
	const [oldest] = known.keys();
	if (known.size > MOST) {
		forget(oldest);
	}
	return page;
}

/* What is shown ------------------------------------------------------ */

let shown = { name: nameOf(location), since: 0 };
/** The scripts that this window has run, so that none runs twice. */
const ran = new Set([...document.scripts].map(({ src, textContent }) => src || textContent));

const tray = () => document.querySelector<HTMLElement>("[data-tray]");
const keysOf = (part: Part | null) => [
	...(part?.querySelectorAll<HTMLAnchorElement>("[data-stop]") ?? []),
];
/** What moves the raised key, while it is on its way. */
const slides = () => tray()?.querySelector("[data-mark]")?.getAnimations() ?? [];
const isInMenu = (name: string) => keysOf(tray()).some((key) => nameOf(new URL(key.href)) === name);

/** Resolves when the page would not be shown without its looks. */
async function fetchSheets(doc: Document) {
	await Promise.all(
		[...doc.querySelectorAll(SHEET)].map(async (sheet) => {
			if (document.querySelector(`link[href="${addressOf(sheet)}"]`)) {
				return;
			}
			const copy = document.importNode(sheet) as HTMLLinkElement;
			// Fetched, but it changes nothing yet.
			copy.media = "not all";
			const { promise, resolve } = Promise.withResolvers<unknown>();
			copy.addEventListener("load", resolve);
			copy.addEventListener("error", resolve);
			document.head.appendChild(copy);
			await promise;
		}),
	);
}

/** A sheet is the same one whatever else is said of it here. */
const named = (el: Element) => (el.matches(SHEET) ? addressOf(el) : el.outerHTML);

/** Title, description, addresses and styles. Styles stay, since the next page may want them again. */
function changeHead(doc: Document) {
	const here = new Map([...document.head.children].map((el) => [named(el), el]));
	const wanted = [...doc.head.children, ...doc.body.querySelectorAll(SHEET)].filter(
		(el) => !el.matches("script:not([type='application/ld+json'])"),
	);
	let last: Element | undefined;
	for (const el of wanted) {
		const name = named(el);
		const mine = here.get(name) ?? document.importNode(el, true);
		if (!here.delete(name)) {
			// In the order of the page: of two rules of the same weight the later one counts.
			document.head.insertBefore(mine, last ? last.nextSibling : document.head.firstChild);
		}
		if (mine.matches(SHEET)) {
			mine.removeAttribute("media");
		}
		last = mine;
	}
	for (const el of here.values()) {
		if (
			el.matches("title, meta, [rel='canonical'], [rel='alternate'], [type='application/ld+json']")
		) {
			el.remove();
		}
	}
}

/** The masthead stays; only which key is yours changes, and where the other language is. */
function changeTray(doc: Document) {
	const mine = tray();
	if (!mine) {
		return;
	}
	const theirs = keysOf(doc);
	for (const [i, key] of keysOf(mine).entries()) {
		const like = theirs[i];
		key.className = like.className;
		const current = like.getAttribute("aria-current");
		if (current) {
			key.setAttribute("aria-current", current);
		} else {
			key.removeAttribute("aria-current");
		}
		key.closest("li")?.toggleAttribute("data-fold", "fold" in (like.closest("li")?.dataset ?? {}));
	}
	const other = "[data-other-language]";
	const address = doc.querySelector(other);
	if (address) {
		mine.querySelector(other)?.setAttribute("href", addressOf(address));
	}
	// Pressed, it is on its way there already (slide.ts), and will stand when it has arrived.
	if (mine.dataset.slide !== "landing" || slides().length === 0) {
		standMark(mine);
	}
}

/** A script in HTML that is put into a page does not run by itself. */
function runScripts(page: HTMLElement) {
	for (const script of page.querySelectorAll("script")) {
		const name = script.src || script.textContent;
		if ((script.type && script.type !== "module") || ran.has(name)) {
			continue;
		}
		ran.add(name);
		const copy = document.createElement("script");
		for (const { name: attribute, value } of script.attributes) {
			copy.setAttribute(attribute, value);
		}
		copy.textContent = script.textContent;
		script.replaceWith(copy);
	}
}

/**
 * The pages of the menu are kept as they are left, with their lit keys and all, so that coming back
 * to one starts nothing.
 */
function leave(page: HTMLElement, { name, since }: typeof shown) {
	for (const list of page.querySelectorAll("[data-glide]")) {
		// The pointer will not say so itself.
		list.dispatchEvent(new Event("pointerleave"));
	}
	// A frame would load again when it is back, and play on nowhere until then.
	for (const player of page.querySelectorAll<HTMLDetailsElement>("details[open]:has(iframe)")) {
		player.open = false;
	}
	// Back is pressed often, and what the browser loaded first is not here yet.
	const again = load(name, "low", since);
	const isKept =
		isInMenu(name) && performance.now() - since < FRESH && !page.querySelector("astro-island");
	if (!isKept) {
		endPage(page);
		return;
	}
	void again.then((it) => {
		if (it && !it.main && shown.name !== name) {
			it.main = page;
		} else if (it?.main !== page && shownPage() !== page) {
			endPage(page);
		}
	});
}

function show(name: string, page: Page) {
	const old = shownPage();
	const before = shown;
	const source = page.doc.querySelector("main");
	const isKept = page.main !== undefined;
	const next = page.main ?? (source && document.importNode(source, true));
	if (!next) {
		return;
	}
	delete page.main;
	shown = { name, since: known.get(name)?.since ?? performance.now() };
	// It is there at once instead of coming in (global.css, "Load-in").
	next.dataset.visited = "5";
	// A scroller forgets where it was when it is taken out of the page.
	for (const view of old.querySelectorAll<HTMLElement>("[data-focus]:not([data-turned])")) {
		view.dataset.turned = String(view.scrollLeft);
		view.style.setProperty("--tall", `${view.offsetHeight}px`);
	}
	changeHead(page.doc);
	old.replaceWith(next);
	changeTray(page.doc);
	leave(old, before);
	if (isKept) {
		// A film that goes by itself has stopped when it was taken out.
		for (const film of next.querySelectorAll<HTMLVideoElement>("video[autoplay]")) {
			film.play().catch(() => null);
		}
	} else {
		runScripts(next);
		beginPage(next);
	}
	// A browser that loads a page says its title; this one is said by the shell (src/layouts/SiteShell.tsx).
	const said = document.querySelector("[data-said]");
	if (said) {
		said.textContent = document.title;
	}
	lookAhead(next);
}

/* Going ------------------------------------------------------------- */

/** Names that both have: a title in a list is the one over its article (src/ui/motion.ts). */
function isMorph(from: Part, to: Part): boolean {
	const names = (part: Part) =>
		[...part.querySelectorAll<HTMLElement>('[style*="view-transition-name"]')].map(
			(el) => el.style.viewTransitionName,
		);
	const there = new Set(names(to));
	return names(from).some((name) => there.has(name));
}

/** How far down each entry of the history was left: Safari mixes them up when the page changes. */
const left = new Map<string, number>();

function completeNext(page: HTMLElement) {
	whenIdle(() => {
		complete(page, false);
	});
}

/** Everything on the page is there, or the next part of what was put off (global.css, "Put off"). */
function complete(page: HTMLElement, isAll = true) {
	const { visited } = page.dataset;
	// Left again before that, it waits until it is back.
	if (!visited || page !== shownPage()) {
		return;
	}
	page.dataset.visited = isAll || visited === "1" ? "" : String(Number(visited) - 1);
	// Where its scrollers were when it was left.
	for (const view of page.querySelectorAll<HTMLElement>("[data-turned]")) {
		view.scrollTo({ left: Number(view.dataset.turned), behavior: "instant" });
		delete view.dataset.turned;
	}
	completeNext(page);
}

/** Once the raised key of the masthead stands and there is time. */
async function completeLater(page: HTMLElement) {
	await Promise.allSettled(slides().map(({ finished }) => finished));
	completeNext(page);
}

/** The top of the page, a heading, or where somebody was before; at once, whatever a link does. */
function place({ destination, navigationType }: NavigateEvent) {
	const behavior = "instant";
	const { hash } = new URL(destination.url);
	const id = decodeURIComponent(hash.slice(1));
	const heading = id && document.querySelector(`#${CSS.escape(id)}`);
	const top = navigationType === "traverse" ? left.get(destination.key) : undefined;
	const page = shownPage();
	const lens = page.querySelector("[data-focus]");
	// How far down that is takes all that is above it.
	if (lens ? lens.getBoundingClientRect().top < innerHeight : heading || top) {
		complete(page);
	}
	if (heading && top === undefined) {
		heading.scrollIntoView({ behavior });
	} else {
		window.scrollTo({ top: top ?? 0, behavior });
	}
	void completeLater(page);
	document.dispatchEvent(new Event(CHANGED));
}

let latest: NavigateEvent | undefined;

/** A browser that takes longer than this for the picture of the old page is not asked for another. */
const PICTURE = 100;
let isSlow = false;

async function visit(e: NavigateEvent, name: string) {
	latest = e;
	const page = await load(name, "high");
	if (page) {
		await fetchSheets(page.doc);
	}
	if (latest !== e) {
		return; // Somebody has gone on already.
	}
	if (!page) {
		location.reload();
		return;
	}
	const asked = performance.now();
	const change = () => {
		isSlow ||= performance.now() - asked > PICTURE;
		if (latest === e) {
			show(name, page);
			place(e);
		}
	};
	const isPlain =
		(e.navigationType !== "traverse" && isInMenu(name)) ||
		e.hasUAVisualTransition ||
		still.matches ||
		isSlow ||
		!isMorph(shownPage(), page.main ?? page.doc);
	if (isPlain) {
		document.activeViewTransition?.skipTransition();
		change();
	} else {
		const { ready, updateCallbackDone } = document.startViewTransition(change);
		ready.catch(() => null); // Skipped: another press, or a hidden tab.
		await updateCallbackDone;
	}
}

const ELSEWHERE = /^\/(?:api|draft|embed|en|og|search)(?=\/|$)|\.\w+$/u;
const { locale } = splitLocale(location.pathname);

/** A page of this site in this language. The other one has other words in its masthead too. */
function isPage(url: URL): boolean {
	const own = splitLocale(url.pathname);
	return url.origin === location.origin && own.locale === locale && !ELSEWHERE.test(own.path);
}

function onNavigate(e: NavigateEvent) {
	const { destination, navigationType } = e;
	const isBack = navigationType === "traverse";
	if (
		!e.canIntercept ||
		e.hashChange ||
		e.formData ||
		e.downloadRequest !== null ||
		navigationType === "reload" ||
		// `history.pushState` and the like: whoever says so has done the rest.
		(destination.sameDocument && !isBack)
	) {
		return;
	}
	const url = new URL(destination.url);
	// Going back within this window is always to a page that was shown here.
	if (!isBack && !isPage(url)) {
		return;
	}
	const name = nameOf(url);
	left.set(navigation.currentEntry?.key ?? "", scrollY);
	if (name === shown.name) {
		// Where you are already: to the top, or to where the address says.
		latest = e;
		e.intercept({ scroll: isBack || url.hash ? "after-transition" : "manual" });
		if (!isBack && !url.hash) {
			window.scrollTo({ top: 0, behavior: still.matches ? "auto" : "smooth" });
		}
		const mine = tray();
		if (mine?.dataset.slide === "landing") {
			standMark(mine);
		}
		return;
	}
	e.intercept({ scroll: "manual", handler: () => visit(e, name) });
}

/* Ahead ------------------------------------------------------------- */

const isSaving = () =>
	(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;

const nameIn = (link: HTMLAnchorElement | null | undefined): string | undefined => {
	const url = link && URL.parse(link.href);
	return url && isPage(url) && nameOf(url) !== shown.name ? nameOf(url) : undefined;
};

/** One after the other, so that they are in nobody's way. */
let queue = Promise.resolve();
function fetchLater(name: string) {
	queue = queue.then(async () => {
		const { promise, resolve } = Promise.withResolvers<unknown>();
		whenIdle(resolve);
		await promise;
		await load(name, "low");
	});
}

let watched: IntersectionObserver | undefined;
/**
 * The pages of the menu, and those that the links on the screen lead to. A finger never rests on a
 * link, and a page that Cloudflare has forgotten takes a second to make.
 */
function lookAhead(page: HTMLElement) {
	watched?.disconnect();
	if (isSaving()) {
		return;
	}
	const wanted = new Set<string>();
	watched = new IntersectionObserver((entries, observer) => {
		for (const { target, isIntersecting } of entries) {
			const name = isIntersecting && nameIn(target as HTMLAnchorElement);
			if (name && !wanted.has(name) && wanted.size < NEAR) {
				wanted.add(name);
				fetchLater(name);
				observer.unobserve(target);
			}
		}
	});
	for (const link of page.querySelectorAll("a[href]")) {
		watched.observe(link);
	}
}

function expect(e: Event) {
	const link = (e.target as Element).closest<HTMLAnchorElement>("a[href]");
	const name = nameIn(link);
	if (name) {
		void load(name).then((page) => page && fetchSheets(page.doc));
	} else if (!link && e.type === "pointerdown") {
		complete(shownPage()); // The table of contents, say, asks where everything is.
	}
}

function ahead() {
	for (const key of isSaving() ? [] : keysOf(tray())) {
		const name = nameIn(key);
		if (name) {
			fetchLater(name);
		}
	}
	lookAhead(shownPage());
}

function start() {
	if (document.readyState === "complete") {
		ahead();
	} else {
		addEventListener("load", ahead, { once: true });
	}
	if (!("navigation" in globalThis)) {
		return; // Then at least Cloudflare has them ready.
	}
	navigation.addEventListener("navigate", onNavigate);
	// Whoever scrolls may be on the way to what is not there yet.
	document.addEventListener(
		"scroll",
		() => {
			if (scrollY > 0) {
				complete(shownPage());
			}
		},
		{ passive: true },
	);

	let resting = 0;
	document.addEventListener("pointerover", (e) => {
		clearTimeout(resting);
		if (e.pointerType === "mouse") {
			resting = globalThis.setTimeout(expect, RESTS, e) as unknown as number;
		}
	});
	document.addEventListener("pointerdown", expect, { passive: true });
	document.addEventListener("focusin", expect);
}

start();
