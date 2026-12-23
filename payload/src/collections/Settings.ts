import type { GlobalConfig } from "payload";

import { anyone } from "./access";

export const Settings: GlobalConfig = {
	slug: "settings",
	label: { en: "Settings", zh: "站点设置" },
	access: { read: anyone },
	versions: false,
	fields: [
		{ name: "title", type: "text", label: { en: "Site title", zh: "网站名" }, required: true },
		{
			name: "tagline",
			type: "text",
			label: { en: "Sentence on the home page", zh: "首页的一句话" },
			localized: true,
		},
		{
			name: "menu",
			type: "array",
			label: { en: "Menu", zh: "菜单" },
			labels: {
				singular: { en: "Link", zh: "链接" },
				plural: { en: "Links", zh: "链接" },
			},
			fields: [
				{
					name: "label",
					type: "text",
					label: { en: "Label", zh: "文字" },
					localized: true,
					required: true,
				},
				{ name: "url", type: "text", label: { en: "Address", zh: "地址" }, required: true },
			],
		},
	],
};
