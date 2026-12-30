import reactRenderer from "@astrojs/react/server.js";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { parseHTML } from "linkedom";

type Component = Parameters<AstroContainer["renderToString"]>[0];
type RenderOptions = NonNullable<Parameters<AstroContainer["renderToString"]>[1]>;

let containerPromise: Promise<AstroContainer> | undefined;

async function createContainer() {
	const container = await AstroContainer.create();
	container.addServerRenderer({ name: "@astrojs/react", renderer: reactRenderer });
	return container;
}

function getContainer(): Promise<AstroContainer> {
	containerPromise ??= createContainer();
	return containerPromise;
}

/** Renders a component through Astro's own server renderer, as a page would. */
export async function render(component: Component, options?: RenderOptions): Promise<string> {
	const container = await getContainer();
	return container.renderToString(component, options);
}

/** Renders a whole page, with the React parts in it, and gives what a browser would get. */
export async function renderPage(
	page: Component,
	{ path, params }: { path: string; params: Record<string, string> },
) {
	const container = await createContainer();
	const response = await container.renderToResponse(page, {
		params,
		partial: false,
		request: new Request(new URL(path, "https://site.test")),
	});
	return { response, html: await response.text() };
}

/** Renders a component and parses the result, so tests can query the markup instead of grepping. */
export async function renderDom(component: Component, options?: RenderOptions) {
	const html = await render(component, options);
	const { document } = parseHTML(`<!doctype html><html><body>${html}</body></html>`);
	return { html, document, root: document.body };
}

/**
 * Makes markup comparable across checkouts and runs: scoped-style ids (`data-astro-cid-*`) are
 * derived from file paths, a class of StyleX from what it says, and indentation inside multi-line
 * attributes is incidental.
 */
export function normalise(html: string): string {
	return html
		.replaceAll(/(?<=class="[^"]*)\bx[a-z0-9]{4,}(?=[ "])/gu, "")
		.replaceAll(/ data-astro-cid-[a-z0-9]+(?:="")?/gu, "")
		.replaceAll(/\s+/gu, " ")
		.replaceAll("> <", "><")
		.trim();
}
