import { describe, expect, it } from "vite-plus/test";

import { findOffenders } from "../../.agents/hooks/check-no-coauthor";

// Built from parts so this file never contains a trailer line itself.
const trailer = (value: string) => ["Co-Authored", "-By: ", value].join("");

describe("check-no-coauthor", () => {
	it("flags a trailer naming a model", () => {
		expect(
			findOffenders(`feat: x\n\n${trailer("Claude Sonnet <noreply@anthropic.com>")}`),
		).toHaveLength(1);
		expect(findOffenders(trailer("GPT-5 <bot@openai.com>"))).toHaveLength(1);
		expect(findOffenders(trailer("Copilot <copilot@github.com>"))).toHaveLength(1);
	});

	it("matches case-insensitively and with odd spacing", () => {
		expect(findOffenders("co-authored-by :  claude")).toHaveLength(1);
		expect(findOffenders("> CO-AUTHORED-BY: Gemini")).toHaveLength(1);
	});

	it("allows trailers naming people and ordinary messages", () => {
		expect(findOffenders(trailer("Ada Lovelace <ada@example.com>"))).toHaveLength(0);
		expect(findOffenders("fix: handle claude-like names in the docs")).toHaveLength(0);
		expect(findOffenders("Signed-off-by: Ada <ada@example.com>")).toHaveLength(0);
	});
});
