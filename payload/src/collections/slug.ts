import {
	ValidationError,
	type Field,
	type FieldHook,
	type PayloadRequest,
	type SlugField,
	type Where,
} from "payload";

import { addressFor, isMadeUp, makeUp, slugify } from "./address";

interface Entry {
	id: number;
	title?: string | null;
	slug?: string | null;
	publishedAt?: string | null;
	_status?: string;
}

const field = {
	name: "slug",
	type: "slug",
	label: { en: "Address", zh: "网址" },
} as const;

const TAKEN = {
	en: "Another entry has this address.",
	zh: "这个网址已经被别的内容用了，换一个吧。",
};
const MISSING = {
	en: "Write an address for this entry before it is published.",
	zh: "发布前请先填一个英文网址（点锁形图标解锁）。",
};
const inWords = (words: { en: string; zh: string }, { i18n }: PayloadRequest) =>
	i18n.language.startsWith("zh") ? words.zh : words.en;

/** Payload looks at the drafts only, but the address of a row has to be its own as well. */
const isTakenBeside =
	(collection: "posts" | "pages", id: number | undefined, req: PayloadRequest) =>
	async (slug: string) => {
		const where: Where = {
			slug: { equals: slug },
			...(id === undefined ? {} : { id: { not_equals: id } }),
		};
		const found = await Promise.all(
			[true, false].map((draft) =>
				req.payload.find({
					collection,
					where,
					draft,
					limit: 1,
					depth: 0,
					pagination: false,
					select: { slug: true },
					overrideAccess: true,
					req,
				}),
			),
		);
		return found.some(({ docs }) => docs.length > 0);
	};

const followTitle: FieldHook<Entry, string | null | undefined, Entry> = async ({
	collection,
	data,
	originalDoc: before,
	req,
	value,
}) => {
	if (!value || (collection?.slug !== "posts" && collection?.slug !== "pages")) {
		return value;
	}
	const isTaken = isTakenBeside(collection.slug, before?.id, req);
	const address = await addressFor({
		before: before && {
			slug: before.slug,
			title: before.title,
			isOut: before._status === "published" || Boolean(before.publishedAt),
		},
		isTaken,
		title: data?.title,
		value,
	});
	if (address !== before?.slug && address === value && (await isTaken(address))) {
		throw new ValidationError(
			{ collection: collection.slug, errors: [{ message: inWords(TAKEN, req), path: "slug" }] },
			req.t,
		);
	}
	return address;
};

/** The address of an entry: one in both languages, so the switch between them is only a prefix. */
export const address: SlugField = {
	...field,
	useAsSlug: "title",
	slugify: ({ valueToSlugify }) => slugify(valueToSlugify) || undefined,
	defaultValue: makeUp,
	validate: (value, { req }) =>
		!value || isMadeUp(value) ? inWords(MISSING, req as PayloadRequest) : true,
	admin: {
		position: "sidebar",
		description: {
			en: "Made from the title until the entry is published.",
			zh: "发布前会跟着英文标题变；标题是中文时，请点锁形图标自己填一个英文的。",
		},
	},
	hooks: { beforeChange: [followTitle] },
};

/** The address of a series, a category or a tag. */
export const termAddress: Field = {
	...field,
	useAsSlug: "name",
	slugify: ({ valueToSlugify }) => slugify(valueToSlugify) || undefined,
	admin: {
		description: {
			en: "Made from the name when it is first saved.",
			zh: "第一次保存时按英文名称生成；名称是中文时，请自己填一个英文的。",
		},
	},
};
