import path from "node:path";

import { createServer } from "vite-plus";
import { expect, test } from "vite-plus/test";

import { stylexCss } from "../../config/stylex";

test("leaves light-dark() as it is in development, where nobody sets what stands for it", async () => {
	const server = await createServer({
		configFile: false,
		root: path.resolve(import.meta.dirname, "../.."),
		logLevel: "silent",
		appType: "custom",
		server: { ws: false, watch: null },
		optimizeDeps: { noDiscovery: true },
		plugins: [stylexCss(true)],
	});
	try {
		await server.listen(0);
		await server.transformRequest("/src/components/looks/instagram.ts");
		const [address = ""] = server.resolvedUrls?.local ?? [];
		const response = await fetch(new URL("/virtual:stylex.css", address));
		const css = await response.text();
		expect(css).toContain("light-dark(");
		expect(css).not.toContain("--lightningcss");
	} finally {
		await server.close();
	}
});
