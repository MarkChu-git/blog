import type { CollectionConfig, Field } from "payload";

import { signedIn } from "./access";
import { address } from "./slug";
import { turnFields, waitForTurn } from "./Turns";

/** Set once, when an entry is first published in any language. */
export const publishedAt: Field = {
	name: "publishedAt",
	type: "date",
	label: { en: "Date", zh: "发布日期" },
	index: true,
	admin: { position: "sidebar", date: { pickerAppearance: "dayAndTime" } },
	hooks: {
		beforeChange: [
			({ value, siblingData }) =>
				value ?? (siblingData._status === "published" ? new Date().toISOString() : value),
		],
	},
};

const PATHS: Record<string, string> = { posts: "/posts/", pages: "/pages/" };

/** Where the editor finds an entry on the site, drafts included. */
export const previewPath = (collection: string, slug: unknown, locale?: string) =>
	`${locale === "zh" ? "/zh" : ""}${PATHS[collection]}${typeof slug === "string" ? slug : ""}?preview`;

export const writing = {
	drafts: { autosave: { interval: 800 } },
	maxPerDoc: 30,
} satisfies CollectionConfig["versions"];

export const Posts: CollectionConfig = {
	slug: "posts",
	labels: { singular: { en: "Post", zh: "文章" }, plural: { en: "Posts", zh: "文章" } },
	access: { read: signedIn },
	admin: {
		useAsTitle: "title",
		components: { edit: { beforeDocumentControls: ["/admin/SaveState#SaveState"] } },
		defaultColumns: ["title", "_status", "updatedAt", "publishedAt", "series"],
		livePreview: { url: ({ data, locale }) => previewPath("posts", data.slug, locale?.code) },
		preview: (doc, { locale }) => previewPath("posts", doc.slug, locale),
	},
	// What is being written comes first, and a draft has no date yet.
	defaultSort: "-updatedAt",
	trash: true,
	versions: writing,
	hooks: { beforeChange: [waitForTurn] },
	fields: [
		{
			name: "title",
			type: "text",
			label: { en: "Title", zh: "标题" },
			localized: true,
			required: true,
		},
		{ name: "excerpt", type: "textarea", label: { en: "Excerpt", zh: "摘要" }, localized: true },
		{
			name: "content",
			type: "richText",
			label: { en: "Text", zh: "正文" },
			localized: true,
		},
		address,
		publishedAt,
		...turnFields,
		{
			name: "cover",
			type: "upload",
			label: { en: "Picture", zh: "题图" },
			relationTo: "media",
			admin: { position: "sidebar" },
		},
		{
			name: "series",
			type: "relationship",
			label: { en: "Series", zh: "专题" },
			relationTo: "series",
			index: true,
			admin: { position: "sidebar" },
		},
		{
			name: "category",
			type: "relationship",
			label: { en: "Category", zh: "分类" },
			relationTo: "categories",
			admin: { position: "sidebar" },
		},
		{
			name: "tags",
			type: "relationship",
			label: { en: "Tags", zh: "标签" },
			relationTo: "tags",
			hasMany: true,
			admin: { position: "sidebar" },
		},
	],
};
