import type { Block } from "payload";

const LANGUAGES = [
	"ts",
	"tsx",
	"astro",
	"bash",
	"css",
	"diff",
	"dockerfile",
	"go",
	"graphql",
	"html",
	"ini",
	"js",
	"json",
	"jsonc",
	"jsx",
	"md",
	"mdx",
	"python",
	"rust",
	"sql",
	"svelte",
	"text",
	"toml",
	"vue",
	"yaml",
];

export const Code: Block = {
	slug: "code",
	labels: { singular: { en: "Code", zh: "代码" }, plural: { en: "Code", zh: "代码" } },
	fields: [
		{
			type: "row",
			fields: [
				{
					name: "language",
					type: "select",
					label: { en: "Language", zh: "语言" },
					defaultValue: "ts",
					options: LANGUAGES.map((value) => ({ label: value, value })),
				},
				{ name: "filename", type: "text", label: { en: "File name", zh: "文件名" } },
			],
		},
		{ name: "code", type: "code", label: { en: "Code", zh: "代码" }, required: true },
	],
};

export const Callout: Block = {
	slug: "callout",
	labels: { singular: { en: "Callout", zh: "提示框" }, plural: { en: "Callouts", zh: "提示框" } },
	fields: [
		{
			name: "variant",
			type: "select",
			label: { en: "Kind", zh: "类型" },
			defaultValue: "note",
			options: [
				{ label: { en: "Note", zh: "说明" }, value: "note" },
				{ label: { en: "Tip", zh: "技巧" }, value: "tip" },
				{ label: { en: "Warning", zh: "注意" }, value: "warning" },
				{ label: { en: "Danger", zh: "危险" }, value: "danger" },
			],
		},
		{ name: "title", type: "text", label: { en: "Title", zh: "标题" } },
		{ name: "body", type: "textarea", label: { en: "Text", zh: "内容" } },
	],
};

/** What is known of the link stays with it (`link`), as in the EmDash plugin. */
export const Link: Block = {
	slug: "linkcard",
	labels: { singular: { en: "Link", zh: "链接" }, plural: { en: "Links", zh: "链接" } },
	fields: [
		{ name: "url", type: "text", label: { en: "Address", zh: "网址" }, required: true },
		{ name: "title", type: "text", label: { en: "Title", zh: "标题" } },
		{ name: "text", type: "textarea", label: { en: "Text", zh: "说明" } },
		{ name: "link", type: "json", admin: { hidden: true } },
	],
};
