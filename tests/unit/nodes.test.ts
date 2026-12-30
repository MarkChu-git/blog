import { Element, Text } from "domhandler";
import { describe, expect, it } from "vite-plus/test";

import { hasClass, isNamed, within } from "../../src/inkstone/nodes";

const part = (name: string, children: (Element | Text)[] = []) =>
	new Element("div", { class: name }, children);

describe("a class", () => {
	it.each([
		["kg-card kg-code-card", "kg-code-card", true],
		["kg-card\n\t kg-code-card", "kg-code-card", true],
		["kg-code-card-wide", "kg-code-card", false],
		["kg-card", "", false],
		["kg-card  kg-code-card", "", false],
	])("of %j is %j: %j", (names, name, isOne) => {
		expect(hasClass(part(names), name)).toBe(isOne);
	});

	it("is not on what has none", () => {
		expect(hasClass(new Element("p", {}), "kg-card")).toBe(false);
	});
});

describe("the name of a node", () => {
	it("is one of several, and only an element has one", () => {
		expect(isNamed(new Element("ol", {}), "ul", "ol")).toBe(true);
		expect(isNamed(new Element("p", {}), "ul", "ol")).toBe(false);
		expect(isNamed(new Text("ul"), "ul")).toBe(false);
	});

	it("is none where there is no node, as at the end of a text", () => {
		expect(isNamed(undefined, "p")).toBe(false);
	});
});

describe("a part of a card", () => {
	it("is found at any depth, but is not the card itself", () => {
		const title = part("title");
		expect(within(part("card", [new Text("x"), part("box", [title])]), "title")).toBe(title);
		expect(within(part("title"), "title")).toBeNull();
	});
});
