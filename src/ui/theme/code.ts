/**
 * The colours of code, as two Shiki themes. Most of a program is ink; four hues of the same
 * lightness and strength say what the rest is, so none of them shouts, and the pink of the keywords
 * is the site's own (`--color-text-accent`). The signs between the words step back. Everything
 * clears 4.5:1 on a card.
 */
import type { ThemeRegistration } from "shiki";

/** [light, dark], as in cat.ts. */
const COLORS = {
	ink: ["#262832", "#e6e7eb"],
	sign: ["#636672", "#9a9da8"],
	comment: ["#636672", "#8b8e9a"],
	keyword: ["#b02f49", "#ffa9b2"],
	string: ["#2d6c4b", "#9ed7b5"],
	call: ["#5c4aac", "#c0b7f8"],
	value: ["#915a23", "#e9c395"],
	type: ["#206694", "#9fcfec"],
} as const;

type Color = keyof typeof COLORS;

/** What the grammars call the pieces of a program. A longer name wins over a shorter one. */
const SCOPES: [Color, string[]][] = [
	["sign", ["punctuation", "keyword.operator", "storage.type.function.arrow", "meta.brace"]],
	["comment", ["comment", "punctuation.definition.comment", "meta.diff.range", "meta.diff.header"]],
	[
		"keyword",
		[
			"keyword",
			"storage",
			"keyword.operator.new",
			"keyword.operator.expression",
			"variable.language",
			"markup.deleted",
			"punctuation.definition.deleted",
		],
	],
	[
		"string",
		[
			"string",
			"punctuation.definition.string",
			"markup.inline.raw",
			"markup.inserted",
			"punctuation.definition.inserted",
		],
	],
	[
		"call",
		[
			"entity.name.function",
			"support.function",
			"entity.other.attribute-name",
			"markup.heading",
			"entity.name.section",
		],
	],
	["value", ["constant", "support.constant", "keyword.other.unit"]],
	[
		"type",
		[
			"entity.name.type",
			"entity.name.class",
			"entity.other.inherited-class",
			"entity.name.tag",
			"support.type",
			"support.class",
			"markup.underline.link",
		],
	],
	// Strings to a grammar, but plain words to a reader.
	["ink", ["string.unquoted.argument", "string.unquoted.plain.out", "meta.template.expression"]],
];

const theme = (name: string, type: "light" | "dark", bg: string): ThemeRegistration => {
	const pick = (color: Color) => COLORS[color][type === "light" ? 0 : 1];
	return {
		name,
		type,
		fg: pick("ink"),
		bg,
		settings: SCOPES.map(([color, scope]) => ({ scope, settings: { foreground: pick(color) } })),
	};
};

// The surface is that of a card (cat.ts), which the block paints itself.
export const codeLight = theme("cat-light", "light", "#ffffff");
export const codeDark = theme("cat-dark", "dark", "#101116");
