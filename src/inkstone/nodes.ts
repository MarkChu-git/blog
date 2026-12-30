/** Small questions to a node of a text, which its library answers only at length. */
import { isTag, type ChildNode, type Element } from "domhandler";
import { DomUtils } from "htmlparser2";

export const hasClass = (element: Element, name: string) =>
	DomUtils.getAttributeValue(element, "class")?.split(/\s+/u).includes(name) ?? false;
/** Whether a node is one of these elements. */
export const isNamed = (node: ChildNode | undefined, ...names: string[]): node is Element =>
	node !== undefined && isTag(node) && names.includes(node.name);

export const within = (element: Element, name: string) =>
	DomUtils.findOne((child) => hasClass(child, name), element.children);
