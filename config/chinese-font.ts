import type { Plugin } from "vite-plus";

/**
 * The strokes of Noto Sans SC are 12 to 15% thinner than those of Geist at the same weight, so in a
 * line with both the Chinese looks pale. These are its weights that look like Geist's 400, 510 and
 * 570 to 600. They are not equal in stroke: a character has many more strokes than a letter, and
 * would be darker than the letters around it.
 *
 * An element has one `font-weight` for both fonts. But a face can say it has a single weight, and
 * then CSS picks the face: 400 to 500 gets 450, above 500 the next one up. So 510 gets 569, and
 * from 570 on it is 660. The share cards are drawn by the same rule (src/features/share/fonts.ts).
 */
export const CHINESE_WEIGHTS = [450, 569, 660];

/**
 * Each rule of the font's stylesheet, once for every weight. The file behind them is the same, so
 * it must stay a file: written into the stylesheet it would be there three times.
 */
export const matchWeights = (css: string) =>
	css
		.replaceAll(".woff2)", ".woff2?no-inline)")
		.replaceAll(/@font-face\s*\{[^}]*\}/gu, (face) =>
			CHINESE_WEIGHTS.map((weight) =>
				face.replace(/font-weight:\s*100 900/u, `font-weight: ${weight}`),
			).join("\n"),
		);

export function chineseFont(): Plugin {
	return {
		name: "chinese-font",
		enforce: "pre",
		transform: {
			filter: { id: /@fontsource-variable\/noto-sans-sc\/wght\.css/u },
			handler: (code) =>
				code.includes("@font-face") ? { code: matchWeights(code), map: null } : undefined,
		},
	};
}
