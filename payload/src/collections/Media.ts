import type { CollectionConfig } from "payload";

import { anyone } from "./access";

export const Media: CollectionConfig = {
	slug: "media",
	labels: { singular: { en: "Picture", zh: "图片" }, plural: { en: "Media", zh: "媒体" } },
	access: { read: anyone },
	versions: false,
	fields: [
		{ name: "alt", type: "text", label: { en: "What it shows", zh: "图片说明" }, required: true },
	],
	// A Worker has no `sharp`, so nothing is cut or resized here.
	upload: {
		crop: false,
		focalPoint: false,
		// A day, not for ever: a file can be replaced under the same name.
		modifyResponseHeaders: ({ headers }) => {
			headers.set("Cache-Control", "public, max-age=86400");
			return headers;
		},
	},
};
