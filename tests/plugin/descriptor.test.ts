import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vite-plus/test";

import createPluginDefault, {
	blogBlocksPlugin,
	createPlugin,
} from "../../plugins/blog-blocks/src/index";
import { pluginPackage, readRepoFile, resolveExport, ROOT } from "./support";

describe("blogBlocksPlugin() descriptor", () => {
	const descriptor = blogBlocksPlugin();

	it("has exactly the fields EmDash reads from a descriptor", () => {
		expect(Object.keys(descriptor).toSorted()).toStrictEqual([
			"componentsEntry",
			"entrypoint",
			"id",
			"options",
			"version",
		]);
	});

	it("identifies the plugin as blog-blocks 0.1.0", () => {
		expect(descriptor.id).toBe("blog-blocks");
		expect(descriptor.version).toBe("0.1.0");
	});

	it("takes its id and version from the plugin definition it describes", () => {
		const resolved = createPlugin();
		expect(descriptor.id).toBe(resolved.id);
		expect(descriptor.version).toBe(resolved.version);
	});

	it("keeps the version in step with the package manifest", () => {
		expect(descriptor.version).toBe(pluginPackage().version);
	});

	it("uses a plugin id EmDash accepts (lowercase, digits, dashes)", () => {
		expect(descriptor.id).toMatch(/^[a-z0-9-]+$/u);
	});

	it("uses a semver version", () => {
		expect(descriptor.version).toMatch(/^\d+\.\d+\.\d+$/u);
	});

	it("points the entrypoint at the package root", () => {
		expect(descriptor.entrypoint).toBe(pluginPackage().name);
		expect(resolveExport(descriptor.entrypoint)).toBe("./src/index.ts");
	});

	it("points componentsEntry at the ./astro export", () => {
		expect(descriptor.componentsEntry).toBe(`${pluginPackage().name}/astro`);
		expect(resolveExport(descriptor.componentsEntry ?? "")).toBe("./src/astro/index.ts");
	});

	it("resolves both entries to files that exist", () => {
		for (const specifier of [descriptor.entrypoint, descriptor.componentsEntry ?? ""]) {
			const target = resolveExport(specifier);
			expect(target, specifier).toBeDefined();
			expect(existsSync(path.resolve(ROOT, "plugins/blog-blocks", target ?? "")), specifier).toBe(
				true,
			);
		}
	});

	it("starts with empty options", () => {
		expect(descriptor.options).toStrictEqual({});
	});

	it("is plain JSON, so it can be written into the generated plugin module", () => {
		// oxlint-disable-next-line unicorn/prefer-structured-clone -- the JSON round trip is the behaviour under test
		expect(JSON.parse(JSON.stringify(descriptor))).toStrictEqual(descriptor);
		expect(structuredClone(descriptor)).toStrictEqual(descriptor);
	});

	it("returns a fresh object on every call", () => {
		const a = blogBlocksPlugin();
		const b = blogBlocksPlugin();
		expect(a).toStrictEqual(b);
		expect(a).not.toBe(b);
		expect(a.options).not.toBe(b.options);
	});

	it("is not affected by mutations of an earlier descriptor", () => {
		const first = blogBlocksPlugin();
		first.options = { polluted: true };
		first.id = "changed";
		expect(blogBlocksPlugin().options).toStrictEqual({});
		expect(blogBlocksPlugin().id).toBe("blog-blocks");
	});
});

describe("plugin package manifest", () => {
	const pkg = pluginPackage();

	it("is a private ES module package under the @local scope", () => {
		expect(pkg.name).toBe("@local/blog-blocks");
		expect(pkg.private).toBe(true);
		expect(pkg.type).toBe("module");
	});

	it("exports only the entrypoint, the Astro components and what a link says", () => {
		expect(Object.keys(pkg.exports)).toStrictEqual([".", "./astro", "./link"]);
	});

	it("ships TypeScript sources straight from src/", () => {
		for (const target of Object.values(pkg.exports)) {
			expect(target).toMatch(/^\.\/src\/.+\.ts$/u);
		}
	});

	it("declares astro and emdash as peers rather than bundling them", () => {
		expect(Object.keys(pkg.peerDependencies ?? {}).toSorted()).toStrictEqual(["astro", "emdash"]);
	});
});

describe("plugin wiring in the site", () => {
	const astroConfig = readRepoFile("astro.config.ts");
	const sitePackage = JSON.parse(readRepoFile("package.json")) as {
		dependencies: Record<string, string>;
	};

	it("is installed as a local file dependency", () => {
		expect(sitePackage.dependencies["@local/blog-blocks"]).toBe("file:plugins/blog-blocks");
	});

	it("is imported and registered in the emdash() integration", () => {
		expect(astroConfig).toContain('import { blogBlocksPlugin } from "@local/blog-blocks";');
		expect(astroConfig).toMatch(/plugins:\s*\[[^\]]*blogBlocksPlugin\(\)/u);
	});

	it("is registered as a trusted native plugin, not a sandboxed one", () => {
		expect(astroConfig).not.toMatch(/sandboxed:\s*\[[^\]]*blogBlocks/u);
	});
});

describe("module exports", () => {
	it("exposes the descriptor factory and the plugin factory", () => {
		expect(blogBlocksPlugin).toBeTypeOf("function");
		expect(createPlugin).toBeTypeOf("function");
	});

	it("makes createPlugin the default export for entrypoint loading", () => {
		expect(createPluginDefault).toBe(createPlugin);
	});

	it("takes no required arguments", () => {
		expect(blogBlocksPlugin).toHaveLength(0);
		expect(createPlugin).toHaveLength(0);
	});
});
