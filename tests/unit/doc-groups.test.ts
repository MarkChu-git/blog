import { describe, expect, it } from "vite-plus/test";

import { docGroups } from "../../src/features/docs/groups";
import { postOf } from "../support/inkstone";

const START = { slug: "start", name: "Getting started", names: { zh: "入门" } };
const WRITING = { slug: "writing", name: "Writing" };

const DOCS = [
	postOf("loose", { texts: { en: "Loose ends" } }),
	postOf("install", {
		tags: [START, WRITING],
		texts: { en: { title: "Install", excerpt: "In a minute." }, zh: "安装" },
	}),
	postOf("callouts", { tags: [WRITING], texts: { en: "Callouts" } }),
	postOf("first text", { tags: [START], texts: { en: "Your first text" } }),
	postOf("hidden", { tags: [START], visibility: "unlisted" }),
];

describe("the docs by section", () => {
	it("are under their first tag, in the order of Inkstone, and those without one at the end", () => {
		expect(docGroups(DOCS, "en")).toStrictEqual([
			{
				label: "Getting started",
				docs: [
					{ href: "/docs/install", title: "Install", summary: "In a minute." },
					{ href: "/docs/first%20text", title: "Your first text", summary: "" },
				],
			},
			{ label: "Writing", docs: [{ href: "/docs/callouts", title: "Callouts", summary: "" }] },
			{ label: "Other", docs: [{ href: "/docs/loose", title: "Loose ends", summary: "" }] },
		]);
	});

	it("are only those in the language of the page, and no section is empty", () => {
		expect(docGroups(DOCS, "zh")).toStrictEqual([
			{ label: "入门", docs: [{ href: "/zh/docs/install", title: "安装", summary: "" }] },
		]);
		expect(docGroups([], "en")).toStrictEqual([]);
	});
});
