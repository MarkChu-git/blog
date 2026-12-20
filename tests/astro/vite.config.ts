import { getViteConfig } from "astro/config";
import type { Plugin } from "vite-plus";

import { blogBlocksPlugin } from "../../plugins/blog-blocks/src/index";

const BLOCK_COMPONENTS = "virtual:emdash/block-components";

/**
 * EmDash generates `virtual:emdash/block-components` at build time by importing the
 * `blockComponents` export of every plugin's `componentsEntry`. This reproduces that module from
 * the real plugin descriptor, so `<PortableText>` renders custom blocks exactly as the site does.
 */
function emdashBlockComponents(): Plugin {
	const entries = [blogBlocksPlugin()]
		.map((descriptor) => descriptor.componentsEntry)
		.filter((entry) => entry !== undefined);
	const source = [
		...entries.map((entry, i) => `import { blockComponents as bc${i} } from "${entry}";`),
		`export const pluginBlockComponents = { ${entries.map((_, i) => `...bc${i}`).join(", ")} };`,
	].join("\n");
	const modules = new Map<string, string>([
		[BLOCK_COMPONENTS, source],
		// The site's own emdash() options: nothing here changes how a block renders.
		["virtual:emdash/config", "export default {};"],
		["virtual:emdash/build", "export const devServer = false;"],
	]);
	return {
		name: "test:emdash-virtual-modules",
		resolveId: (id) => (modules.has(id) ? `\0${id}` : undefined),
		load: (id) => modules.get(id.slice(1)),
	};
}

export default getViteConfig(
	{
		plugins: [emdashBlockComponents()],
		test: {
			name: "astro",
			include: ["tests/astro/**/*.test.ts"],
			environment: "node",
		},
	},
	{ configFile: false },
);
