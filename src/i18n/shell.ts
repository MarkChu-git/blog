import type { Locale } from "./locale";

/** Words of the parts that also run in the browser: the masthead, the footer, the palette. */
const en = {
	nav: "Primary",
	admin: "Admin",
	search: "Search (⌘K)",
	/** The link to the other language, in that language. */
	otherLanguage: { short: "中", name: "中文" },
	theme: { light: "Light", dark: "Dark", system: "Auto" },
	themeNow: (now: string) => `Theme: ${now}`,
	themeButton: (now: string, next: string) => `Theme: ${now}. Switch to ${next}.`,
	rss: "RSS",
	archive: "Archive",
	shortcuts: "Shortcuts",
	newTab: "(opens in new tab)",
	onThisPage: "On this page",
	palette: {
		label: "Search and commands",
		placeholder: "Search…",
		empty: "Nothing found",
		start: "Type to search",
		goTo: "Go to",
		appearance: "Appearance",
		content: "Content",
		feed: "RSS feed",
		untitled: "Untitled",
		theme: { light: "Theme: Light", dark: "Theme: Dark", system: "Theme: System" },
		collections: {
			posts: "Writing",
			notes: "Notes",
			docs: "Docs",
			projects: "Projects",
			pages: "Pages",
		} as Record<string, string | undefined>,
	},
	sheet: {
		title: "Keyboard shortcuts",
		close: "Close",
		single: "Single-key shortcuts",
		keys: {
			search: "Search, or go anywhere",
			step: "Next and previous in a list",
			open: "Open it",
			theme: "Change the theme",
			help: "This list",
		},
	},
};

export type ShellStrings = typeof en;

const zh: ShellStrings = {
	nav: "主导航",
	admin: "后台",
	search: "搜索（⌘K）",
	otherLanguage: { short: "EN", name: "English" },
	theme: { light: "浅色", dark: "深色", system: "跟随系统" },
	themeNow: (now) => `主题：${now}`,
	themeButton: (now, next) => `主题：${now}。切换到${next}。`,
	rss: "RSS",
	archive: "归档",
	shortcuts: "快捷键",
	newTab: "（在新标签页打开）",
	onThisPage: "本页目录",
	palette: {
		label: "搜索与命令",
		placeholder: "搜索…",
		empty: "没有找到",
		start: "输入文字开始搜索",
		goTo: "前往",
		appearance: "外观",
		content: "内容",
		feed: "RSS 订阅",
		untitled: "未命名",
		theme: { light: "主题：浅色", dark: "主题：深色", system: "主题：跟随系统" },
		collections: {
			posts: "文章",
			notes: "笔记",
			docs: "文档",
			projects: "项目",
			pages: "页面",
		},
	},
	sheet: {
		title: "键盘快捷键",
		close: "关闭",
		single: "单键快捷键",
		keys: {
			search: "搜索，或者去任何页面",
			step: "列表里的下一项和上一项",
			open: "打开",
			theme: "切换主题",
			help: "显示这张表",
		},
	},
};

export const shellStrings: Record<Locale, ShellStrings> = { en, zh };
