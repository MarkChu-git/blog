import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { isTyping, shortcutsEnabled } from "../../src/features/palette/shortcuts";
import { stepRow } from "../../src/features/palette/step-row";
import SiteShell from "../../src/layouts/SiteShell";
import { stubMatchMedia } from "./helpers";

function showModal(this: HTMLDialogElement) {
	this.open = true;
}
function close(this: HTMLDialogElement) {
	this.open = false;
	this.dispatchEvent(new Event("close"));
}
const focused = () => document.activeElement?.textContent;

beforeAll(async () => {
	await import("../../src/features/palette/shell");
});

beforeEach(() => {
	stubMatchMedia();
	localStorage.clear();
	// jsdom has neither.
	Object.assign(Element.prototype, { scrollIntoView: vi.fn<() => void>() });
	Object.assign(HTMLDialogElement.prototype, { showModal, close });
});

afterEach(() => {
	vi.unstubAllGlobals();
});

function shell() {
	render(
		<SiteShell siteTitle="S" menu={[]} pathname="/" year={2026}>
			<ul>
				<li data-glide-item>
					<a href="/a">a</a>
				</li>
				<li data-glide-item>
					<a href="/b">b</a>
				</li>
			</ul>
			<input aria-label="field" />
		</SiteShell>,
	);
}

describe("single-key shortcuts", () => {
	it("j and k walk through the rows and stop at the ends", async () => {
		shell();
		for (const [key, expected] of [
			["j", "a"],
			["j", "b"],
			["j", "b"],
			["k", "a"],
			["k", "a"],
		]) {
			fireEvent.keyDown(document.activeElement ?? document, { key });
			// The step is fetched with the first press.
			await vi.waitFor(() => {
				expect(focused()).toBe(expected);
			});
		}
	});

	it("leave typing alone", () => {
		shell();
		const field = screen.getByLabelText("field");
		field.focus();
		fireEvent.keyDown(field, { key: "j" });
		expect(document.activeElement).toBe(field);
		expect(isTyping(field)).toBe(true);
		expect(isTyping(document.body)).toBe(false);
	});

	it("? opens the list, where they can be switched off for good", async () => {
		shell();
		fireEvent.keyDown(document, { key: "?" });
		const dialog = await screen.findByRole("dialog", { name: "Keyboard shortcuts" });
		fireEvent.click(screen.getByRole("checkbox", { name: "Single-key shortcuts" }));
		expect(shortcutsEnabled()).toBe(false);
		fireEvent.click(screen.getByRole("button", { name: "Close" }));
		await vi.waitFor(() => {
			expect(dialog.isConnected).toBe(false);
		});
		fireEvent.keyDown(document, { key: "?" });
		expect(screen.queryByRole("dialog")).toBeNull();
	});

	it("the footer opens the list too", async () => {
		shell();
		fireEvent.click(screen.getByRole("button", { name: "Shortcuts" }));
		await expect(screen.findByRole("dialog")).resolves.toBeInstanceOf(HTMLElement);
		fireEvent.click(screen.getByRole("button", { name: "Close" }));
	});

	it("stepRow reports when there is nothing to step through", () => {
		document.body.innerHTML = "";
		expect(stepRow(1)).toBe(false);
	});
});
