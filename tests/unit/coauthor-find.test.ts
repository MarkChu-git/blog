import { describe, expect, it } from "vite-plus/test";

import { findOffenders } from "../../.agents/hooks/check-no-coauthor";

// Built from parts so this file never contains a trailer line itself (check:no-coauthor --tree
// scans every tracked file, this one included).
const KEY = ["Co-Authored", "By"].join("-");
const trailer = (value: string, key = KEY) => `${key}: ${value}`;

describe("findOffenders: model and vendor names", () => {
	it("flags a trailer naming any known model, assistant or vendor", () => {
		const names = [
			"Claude",
			"Anthropic",
			"Opus 5",
			"Sonnet",
			"Haiku",
			"Fable",
			"GPT-5",
			"OpenAI",
			"Codex",
			"Gemini",
			"Bard",
			"Copilot",
			"Llama 4",
			"Mistral",
			"Mixtral",
			"DeepSeek",
			"Qwen",
			"Grok",
			"Cursor Agent",
			"Aider",
			"Devin",
			"Cline",
			"Windsurf",
			"Assistant",
			"The AI",
			"Some LLM",
		];
		for (const name of names) {
			expect(findOffenders(trailer(name)), `[${name}]`).toStrictEqual([trailer(name)]);
		}
	});

	it("matches the name regardless of case", () => {
		for (const name of ["CLAUDE", "cLaUdE", "claude"]) {
			expect(findOffenders(trailer(name)), `[${name}]`).toHaveLength(1);
		}
	});

	it("flags a trailer whose only tell is a vendor e-mail address", () => {
		expect(findOffenders(trailer("Helper <noreply@anthropic.com>"))).toHaveLength(1);
		expect(findOffenders(trailer("Helper <bot@openai.com>"))).toHaveLength(1);
		expect(findOffenders(trailer("Helper <bot@x.ai>"))).toHaveLength(1);
	});

	it("flags a model name embedded in a longer display name", () => {
		expect(findOffenders(trailer("Claude Sonnet 5.5 <noreply@anthropic.com>"))).toHaveLength(1);
	});
});

describe("findOffenders: trailer spelling", () => {
	it("recognises every spelling of the key", () => {
		const keys = [
			"Co-Authored-By",
			"co-authored-by",
			"CO-AUTHORED-BY",
			"Co-authored-by",
			"CoAuthoredBy",
			"Co-AuthoredBy",
			"Coauthored-by",
		];
		for (const key of keys) {
			expect(findOffenders(trailer("Claude", key)), `[${key}]`).toHaveLength(1);
		}
	});

	it("recognises a trailer despite spacing, quoting and list markers", () => {
		const lines = {
			"spaces before the colon": `${KEY} : Claude`,
			"no space after the colon": `${KEY}:Claude`,
			"many spaces after the colon": `${KEY}:     Claude`,
			"leading indentation": `    ${trailer("Claude")}`,
			"a quote marker": `> ${trailer("Claude")}`,
			"a bullet": `- ${trailer("Claude")}`,
			"a starred bullet": `* ${trailer("Claude")}`,
			"a tab": `\t${trailer("Claude")}`,
		};
		for (const [label, line] of Object.entries(lines)) {
			expect(findOffenders(line), `[${label}]`).toHaveLength(1);
		}
	});

	it("trims the reported line", () => {
		expect(findOffenders(`   ${trailer("Claude")}   `)).toStrictEqual([trailer("Claude")]);
	});
});

describe("findOffenders: multi-line messages", () => {
	it("finds a trailer at the end of a conventional commit message", () => {
		const message = `feat: add a thing\n\nLonger body.\n\n${trailer("Claude")}\n`;
		expect(findOffenders(message)).toStrictEqual([trailer("Claude")]);
	});

	it("handles CRLF line endings", () => {
		expect(findOffenders(`fix: x\r\n\r\n${trailer("Claude")}\r\n`)).toStrictEqual([
			trailer("Claude"),
		]);
	});

	it("reports every offending trailer in order", () => {
		const text = [trailer("Claude"), "body", trailer("GPT-5"), trailer("Gemini")].join("\n");
		expect(findOffenders(text)).toStrictEqual([
			trailer("Claude"),
			trailer("GPT-5"),
			trailer("Gemini"),
		]);
	});

	it("reports only the model among a mix of people and models", () => {
		const text = [trailer("Ada Lovelace <ada@example.com>"), trailer("Claude")].join("\n");
		expect(findOffenders(text)).toStrictEqual([trailer("Claude")]);
	});

	it("finds a trailer in the middle of a long text", () => {
		const filler = "line\n".repeat(5000);
		expect(findOffenders(`${filler}${trailer("Claude")}\n${filler}`)).toHaveLength(1);
	});
});

describe("findOffenders: things that are allowed", () => {
	it.each([
		["an empty string", ""],
		["only whitespace", "  \n\t\n"],
		["a person", trailer("Ada Lovelace <ada@example.com>")],
		["two people", `${trailer("Ada <ada@example.com>")}\n${trailer("Grace <grace@example.org>")}`],
		["a trailer with no value", `${KEY}:`],
		["the key without a colon", `${KEY} Claude`],
		["a different trailer", "Signed-off-by: Claude <c@example.com>"],
		["the author key without co", "Authored-by: Claude"],
		["a model name outside a trailer", "feat: teach the docs about Claude and GPT-5"],
		["a trailer mentioned mid-sentence", `Note: ${trailer("Claude")} is banned`],
		["a name containing ai only as a substring", trailer("Aiden Wainwright <aiden@example.com>")],
		["an address on a look-alike domain", trailer("Ada <ada@x.company>")],
	])("allows %s", (_label, text) => {
		expect(findOffenders(text)).toStrictEqual([]);
	});
});
