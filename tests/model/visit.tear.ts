import { assert, choice, expect, host, test, type Choice } from "@anomaly/tear/mbt";

import { give, openPage } from "./page";

/**
 * Going from page to page (src/scripts/visit.ts), the real script over a history that the model
 * keeps: links and Back are pressed while earlier pages are still on their way, and those arrive in
 * any order, or not at all. When nothing is on its way any more, what is shown has to be what the
 * address says, its key has to be the current one, and what a page has begun has to go on for as
 * long as it is shown.
 */
type Act =
	| { op: "press"; to: string }
	| { op: "back" }
	| { op: "arrive"; i: number }
	| { op: "fail"; i: number }
	| { op: "wait" };

const MENU = ["/", "/posts", "/notes"];
const PAGES = [...MENU, "/posts/one", "/posts/two"];

const isOn = (path: string, key: string) =>
	path === key || (key !== "/" && path.startsWith(`${key}/`));
const htmlOf = (path: string) =>
	`<!doctype html><html><head><title>${path}</title></head><body><header data-tray><div data-tray-row>
	<a data-stop href="/" ${path === "/" ? "aria-current=page" : ""}></a><ul>${MENU.slice(1)
		.map(
			(key) =>
				`<li><a data-stop href="${key}" ${isOn(path, key) ? "aria-current=page" : ""}></a></li>`,
		)
		.join(
			"",
		)}</ul><span data-mark></span></div></header><main data-is="${path}"></main></body></html>`;

interface Asked {
	path: string;
	answer: (isThere: boolean) => void;
}

let run = 0;

async function openSite() {
	const page = openPage(htmlOf("/"));
	const { window, document } = page;
	const app = {
		...page,
		history: ["/"],
		at: 0,
		asked: [] as Asked[],
		/** The browser has loaded the page itself. */
		isReloaded: false,
		/** The last page that was not to be had. */
		failed: null as string | null,
		begun: new Map<Element, AbortSignal>(),
		navigate: null as ((event: object) => void) | null,
	};
	window.HTMLElement.prototype.getAnimations = () => [];
	window.scrollTo = Object as () => void;
	give({
		addEventListener: window.addEventListener.bind(window),
		requestIdleCallback: (then: () => void) => setTimeout(then, 0),
		IntersectionObserver: class {
			public observe() {
				return this;
			}
			public disconnect() {
				return this;
			}
		},
		DOMParser: window.DOMParser,
		HTMLLinkElement: window.HTMLLinkElement,
		innerHeight: 800,
		scrollY: 0,
		location: {
			href: "https://example.com/",
			origin: "https://example.com",
			pathname: "/",
			search: "",
			reload: () => {
				app.isReloaded = true;
			},
		},
		navigation: {
			addEventListener: (_: string, listen: (event: object) => void) => {
				app.navigate = listen;
			},
		},
		fetch: (path: string) => {
			const { promise, resolve, reject } = Promise.withResolvers<object>();
			app.asked.push({
				path,
				answer: (isThere) => {
					if (isThere) {
						const headers = new Headers({ "Content-Type": "text/html" });
						resolve(new Response(htmlOf(path), { headers }));
					} else {
						reject(new Error("no connection"));
					}
				},
			});
			return promise;
		},
	});
	run += 1;
	// What it knows is of one window, so every run gets a script of its own.
	const { onPage } = await import("../../src/scripts/page");
	onPage((main, gone) => {
		app.begun.set(main, gone);
	});
	await import(`../../src/scripts/visit.ts?run=${run}`);
	document.dispatchEvent(new window.Event("ready"));
	return app;
}

type Site = Awaited<ReturnType<typeof openSite>>;

function go(app: Site, navigationType: "push" | "traverse") {
	app.navigate?.({
		canIntercept: true,
		hashChange: false,
		formData: null,
		downloadRequest: null,
		hasUAVisualTransition: false,
		navigationType,
		destination: {
			url: `https://example.com${app.history[app.at]}`,
			sameDocument: navigationType === "traverse",
		},
		scroll: () => null,
		intercept: ({ handler }: { handler?: () => Promise<void> }) => void handler?.(),
	});
}

const site = host<Site, Act, null>({
	open: openSite,
	clock: "virtual",
	act: async (app, action, { clock }) => {
		switch (action.op) {
			case "press": {
				app.history = [...app.history.slice(0, app.at + 1), action.to];
				app.at += 1;
				go(app, "push");
				break;
			}
			case "back": {
				app.at -= 1;
				go(app, "traverse");
				break;
			}
			case "arrive":
			case "fail": {
				const [asked] = app.asked.splice(action.i, 1);
				if (action.op === "fail") {
					app.failed = asked.path;
				}
				asked.answer(action.op === "arrive");
				break;
			}
			case "wait": {
				break;
			}
			// no default
		}
		await clock?.advanceMs(action.op === "wait" ? 3000 : 1);
		return null;
	},
	observe: (app) => ({
		address: app.history[app.at],
		shown: app.document.querySelector("main")?.dataset.is,
		asked: app.asked.map(({ path }) => path),
		isReloaded: app.isReloaded,
	}),
	close: (app) => {
		app.close();
	},
});

export default test<Act, undefined, { site: typeof site }>({
	id: "visit",
	description: "Going from page to page while others are still on their way",
	maxSteps: 24,
	hosts: { site },
	choices: ({ apps: { site: app } }): Choice<Act>[] =>
		app.isReloaded
			? []
			: [
					...PAGES.map((to) => choice<Act>({ op: "press", to })),
					...(app.at > 0 ? [choice<Act>({ op: "back" }, 3)] : []),
					...app.asked.map((_, i) => choice<Act>({ op: "arrive", i }, 3)),
					...(app.asked.length > 0 ? [choice<Act>({ op: "fail", i: 0 })] : []),
					choice<Act>({ op: "wait" }),
				],
	act: (w, action) => {
		w.hosts.site.send(action);
	},
	check: ({ apps: { site: app } }) => {
		const mains = app.document.querySelectorAll("main");
		expect(mains.length, "shows-one-page").toEqual(1);
		assert(app.begun.get(mains[0])?.aborted === false, "what-is-shown-goes-on");
		const address = app.history[app.at];
		if (app.isReloaded) {
			expect(app.failed, "gives-up-only-what-was-asked-for-last").toEqual(address);
			return;
		}
		if (app.asked.some(({ path }) => path === address)) {
			return;
		}
		expect(mains[0].dataset.is, "shows-what-the-address-says").toEqual(address);
		expect(app.document.title, "is-called-that").toEqual(address);
		const current = [...app.document.querySelectorAll("[data-stop][aria-current]")];
		expect(
			current.map((key) => key.getAttribute("href")),
			"stands-on-its-key",
		).toEqual(MENU.filter((key) => isOn(address, key)));
	},
});
