import path from "node:path";
import { fileURLToPath } from "node:url";

import { cloudflare } from "@cloudflare/vite-plugin";
import { withPayload } from "@payloadcms/tanstack-start";
import stylex from "@stylexjs/unplugin";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import rsc from "@vitejs/plugin-rsc";
import { defineConfig, type PluginOption } from "vite";

import { chineseFont } from "../config/chinese-font";

const here = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(
	withPayload(
		({ pluginOptions }) => ({
			// The site's React components, scripts and pictures are those of the Astro site above.
			publicDir: path.resolve(here, "../public"),
			plugins: [
				cloudflare({
					// `vite dev` keeps to the local D1 and R2, whatever wrangler.jsonc says.
					remoteBindings: false,
					viteEnvironment: { name: "ssr", childEnvironments: ["rsc"] },
				}),
				chineseFont() as PluginOption,
				stylex.vite({
					// StyleX adds its rules to one stylesheet: the site's, never the admin's.
					cssInjectionTarget: (fileName) => /(?:^|\/)site-[\w-]+\.css$/u.test(fileName),
				}) as PluginOption,
				rsc(pluginOptions.rsc),
				tanstackStart(pluginOptions.tanstackStart),
				viteReact(pluginOptions.react),
			],
			// Vite does not minify a server by itself; it halves the Worker.
			build: { minify: true },
			resolve: { dedupe: ["react", "react-dom"] },
			server: { port: 3000, fs: { allow: [path.resolve(here, "..")] } },
		}),
		{ payloadConfigPath: path.resolve(here, "src/payload.config.ts") },
	),
);
