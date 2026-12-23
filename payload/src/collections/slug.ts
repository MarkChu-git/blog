import { getUniqueFieldValue, type Field, type FieldHook } from "payload";
import { slugify } from "payload/shared";

interface Entry {
	id: number;
	title?: string | null;
	slug?: string | null;
	publishedAt?: string | null;
	_status?: string;
}

/** `slug` was made from this and not written by hand; a number at its end tells two apart. */
const isMadeFrom = (slug: string, name: string | undefined) =>
	!!name && slug.startsWith(name) && /^(?:-\d+)?$/u.test(slug.slice(name.length));

/**
 * Payload makes a slug once. But an entry is saved from the moment it is opened, before it has a
 * title, and would be `posts-1` for good. So the slug follows the title until the entry is first
 * published, unless somebody has written one.
 */
const followTitle: FieldHook<Entry, string | null | undefined, Entry> = async ({
	collection,
	data,
	originalDoc: before,
	req,
	value,
}) => {
	const wanted = slugify(data?.title ?? undefined);
	if (
		!collection ||
		!wanted ||
		!before?.slug ||
		value !== before.slug ||
		before._status === "published" ||
		before.publishedAt ||
		isMadeFrom(value, wanted) ||
		!(isMadeFrom(value, collection.slug) || isMadeFrom(value, slugify(before.title ?? undefined)))
	) {
		return value;
	}
	return getUniqueFieldValue({
		id: before.id,
		collection: collection.slug,
		draftsEnabled: true,
		field: "slug",
		overrideAccess: true,
		req,
		value: wanted,
	});
};

/** The address of an entry: one in both languages, so the switch between them is only a prefix. */
export const address: Field = {
	name: "slug",
	type: "slug",
	useAsSlug: "title",
	label: { en: "Address", zh: "网址" },
	admin: {
		position: "sidebar",
		description: {
			en: "Made from the title until the entry is published.",
			zh: "发布前会跟着英文标题变；标题是中文时，请点锁形图标自己填一个英文的。",
		},
	},
	hooks: { beforeChange: [followTitle] },
};
