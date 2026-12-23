import { env } from "cloudflare:workers";
import {
	APIError,
	type CollectionBeforeChangeHook,
	type CollectionConfig,
	type Field,
} from "payload";

import { takeTurn, turnsIn } from "./turn";

/** Who may write next in each entry. What it is for is in `turn.ts`. */
export const Turns: CollectionConfig = {
	slug: "turns",
	access: { read: () => false, create: () => false, update: () => false, delete: () => false },
	admin: { hidden: true },
	versions: false,
	timestamps: false,
	fields: [
		{ name: "entry", type: "text", required: true, unique: true },
		{ name: "number", type: "number", required: true },
		{ name: "tab", type: "text" },
		{ name: "at", type: "number", required: true },
	],
};

/** The turn a text was written in, and the tab that is saving. Neither is shown. */
export const turnFields: Field[] = [
	{ name: "turn", type: "number", admin: { hidden: true } },
	{ name: "tab", type: "text", virtual: true, admin: { hidden: true } },
];

const CHANGED = {
	en: "Not saved: this was changed in another tab or window. Copy what you have written here, then reload the page.",
	zh: "没有保存：这篇内容在别的标签页或窗口里改过了。请先把这里新写的复制出来，再刷新页面。",
};

export const waitForTurn: CollectionBeforeChangeHook = async ({
	collection,
	data,
	operation,
	originalDoc,
	req,
}) => {
	const { tab, ...rest } = data;
	if (operation === "create" || !originalDoc?.id) {
		return rest;
	}
	if (!tab && req.query.autosave) {
		// The editor always says who it is. Without that nobody could tell what is lost.
		throw new APIError("A save from the editor has to name its tab.", 400, null, true);
	}
	const turn = await takeTurn(turnsIn(env.D1), `${collection.slug}:${originalDoc.id}`, {
		tab,
		seen: data.turn ?? 0,
		stored: originalDoc.turn ?? 0,
		now: Date.now(),
	});
	if (turn === null) {
		throw new APIError(
			req.i18n.language.startsWith("zh") ? CHANGED.zh : CHANGED.en,
			409,
			null,
			true,
		);
	}
	return { ...rest, turn };
};
