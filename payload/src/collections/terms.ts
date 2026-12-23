import type { CollectionConfig, Field } from "payload";

import { anyone } from "./access";

const name: Field = {
	name: "name",
	type: "text",
	label: { en: "Name", zh: "名称" },
	localized: true,
	required: true,
};
const slug: Field = { name: "slug", type: "slug", useAsSlug: "name" };
const base = {
	access: { read: anyone },
	admin: { useAsTitle: "name" },
	versions: false,
} satisfies Partial<CollectionConfig>;

/** A series has its own picture and its own order: EmDash could give a term neither. */
export const Series: CollectionConfig = {
	...base,
	slug: "series",
	orderable: true,
	labels: { singular: { en: "Series", zh: "专题" }, plural: { en: "Series", zh: "专题" } },
	fields: [
		name,
		{
			name: "description",
			type: "textarea",
			label: { en: "Description", zh: "介绍" },
			localized: true,
		},
		{ name: "cover", type: "upload", label: { en: "Cover", zh: "封面" }, relationTo: "media" },
		{
			name: "posts",
			type: "join",
			label: { en: "Posts", zh: "文章" },
			collection: "posts",
			on: "series",
			defaultSort: "publishedAt",
		},
		slug,
	],
};

export const Categories: CollectionConfig = {
	...base,
	slug: "categories",
	labels: { singular: { en: "Category", zh: "分类" }, plural: { en: "Categories", zh: "分类" } },
	fields: [name, slug],
};

export const Tags: CollectionConfig = {
	...base,
	slug: "tags",
	labels: { singular: { en: "Tag", zh: "标签" }, plural: { en: "Tags", zh: "标签" } },
	fields: [name, slug],
};
