/**
 * Renders the walls behind the share cards (src/features/share) with the scene of the home page,
 * into src/features/share/walls. The files are committed, because a Worker has no graphics card.
 * Run it after changing the keys, their colours, the light or `src/features/share/places.ts`:
 *
 * Bun scripts/share-walls.ts
 */
import { mkdir } from "node:fs/promises";
import path from "node:path";

import { chromium } from "@playwright/test";
import sharp from "sharp";

import { CARD, PLACES, VIEW, WALLS, type Companion } from "../src/features/share/places";
import { layKeys, WALL } from "../src/features/wall/keys";
import type { MeshKey } from "../src/features/wall/mesh";
import { TONES } from "../src/features/wall/rig";
import type { Shot } from "./share-walls-scene";

const root = path.join(import.meta.dir, "..");
const out = path.join(root, "src/features/share/walls");
const css = await Bun.file(path.join(root, "src/features/wall/wall.css")).text();

/** The daylight half of a colour of the keys, "rgb(1, 2, 3)". */
function material(name: string): string {
	const [, value = ""] = css.split(`--${name}: light-dark(#`);
	const hex = /^[0-9a-f]{6}/u.exec(value)?.[0];
	if (!hex) {
		throw new Error(`No --${name} in wall.css`);
	}
	return `rgb(${[0, 2, 4].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;
}

const build = await Bun.build({
	entrypoints: [path.join(import.meta.dir, "share-walls-scene.ts")],
	target: "browser",
});
const browser = await chromium.launch({
	executablePath: process.env.CHROMIUM_PATH,
	args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage();
await page.addScriptTag({ content: await build.outputs[0].text() });
await mkdir(out, { recursive: true });

for (const [companion, seeds] of Object.entries(WALLS) as [Companion, string[]][]) {
	const { title, beside } = PLACES[companion];
	for (const [i, seed] of seeds.entries()) {
		const keys: MeshKey[] = layKeys(
			seed,
			[title, beside],
			// Whole on the card, under the title or the picture.
			(k) => k.y + k.h < WALL.rows && k.y > 5 && k.x >= title.x && k.x < beside.x + beside.w,
		).map(({ x, y, w, h, tone }) => ({ x, y, w, h, tone: TONES.indexOf(tone) }));
		keys.push({ ...title, tone: TONES.indexOf("fur") });
		if (companion === "picture") {
			keys.push({ ...beside, tone: TONES.indexOf("fur") });
		}
		const shot: Shot = {
			keys,
			title: keys.length - (companion === "picture" ? 2 : 1),
			materials: [...TONES, "bed"].map(material),
			view: VIEW,
			cat: companion === "cat",
			// Twice the size, then half: no jagged edges.
			width: CARD.width * 2,
			height: CARD.height * 2,
		};
		const url = await page.evaluate(
			(s) => (globalThis as unknown as { shoot: (shot: Shot) => string }).shoot(s),
			shot,
		);
		const file = path.join(out, `${companion}-${i + 1}.webp`);
		const png = Buffer.from(url.slice(url.indexOf(",") + 1), "base64");
		const { size } = await sharp(png)
			.resize(CARD.width, CARD.height)
			.webp({ quality: 96 })
			.toFile(file);
		console.log(`${path.relative(root, file)} ${Math.round(size / 1024)} KB`);
	}
}
await browser.close();
