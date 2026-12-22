import { toLocale, type Locale } from "./locale";

/** Words of the small scripts in `src/scripts`, which know the language from `<html lang>`. */
const en = {
	copy: "Copy",
	copyCode: "Copy code to clipboard",
	copied: "Copied",
	copyByHand: "Press ⌘C",
	image: "Image",
	passage: "Copy link to this passage",
	linkCopied: "Link copied",
	copyFailed: "Could not copy",
};

const zh: typeof en = {
	copy: "复制",
	copyCode: "复制代码",
	copied: "已复制",
	copyByHand: "请按 ⌘C",
	image: "图片",
	passage: "复制这段话的链接",
	linkCopied: "链接已复制",
	copyFailed: "没能复制",
};

const scriptStrings: Record<Locale, typeof en> = { en, zh };

export const words = () => scriptStrings[toLocale(document.documentElement.lang)];
