import type { CollectionConfig } from "payload";

export const Users: CollectionConfig = {
	slug: "users",
	labels: { singular: { en: "User", zh: "用户" }, plural: { en: "Users", zh: "用户" } },
	admin: { useAsTitle: "email" },
	auth: true,
	fields: [],
	versions: false,
};
