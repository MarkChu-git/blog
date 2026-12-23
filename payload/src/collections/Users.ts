import { env } from "cloudflare:workers";
import type { CollectionConfig } from "payload";

export const Users: CollectionConfig = {
	slug: "users",
	labels: { singular: { en: "User", zh: "用户" }, plural: { en: "Users", zh: "用户" } },
	admin: { useAsTitle: "email" },
	auth: { cookies: { sameSite: "Lax", secure: env.SITE_URL?.startsWith("https://") ?? false } },
	fields: [],
	versions: false,
};
