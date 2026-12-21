import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { parseHTML } from "linkedom";

type Component = Parameters<AstroContainer["renderToString"]>[0];
type RenderOptions = NonNullable<Parameters<AstroContainer["renderToString"]>[1]>;

let containerPromise: Promise<AstroContainer> | undefined;

function getContainer(): Promise<AstroContainer> {
	containerPromise ??= AstroContainer.create();
	return containerPromise;
}

/** Renders a component through Astro's own server renderer, as a page would. */
export async function render(component: Component, options?: RenderOptions): Promise<string> {
	const container = await getContainer();
	return container.renderToString(component, options);
}

/** Renders a component and parses the result, so tests can query the markup instead of grepping. */
export async function renderDom(component: Component, options?: RenderOptions) {
	const html = await render(component, options);
	const { document } = parseHTML(`<!doctype html><html><body>${html}</body></html>`);
	return { html, document, root: document.body };
}

/**
 * Makes markup comparable across checkouts and runs: scoped-style ids (`data-astro-cid-*`) are
 * derived from file paths, and indentation inside multi-line attributes is incidental.
 */
export function normalise(html: string): string {
	return html
		.replaceAll(/ data-astro-cid-[a-z0-9]+(?:="")?/gu, "")
		.replaceAll(/\s+/gu, " ")
		.replaceAll("> <", "><")
		.trim();
}
