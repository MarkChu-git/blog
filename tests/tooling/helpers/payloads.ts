/**
 * PreToolUse payload shapes for the agents that run the repo's hooks. Each builder mirrors what the
 * agent really sends on stdin (field names taken from each agent's hook documentation).
 */
export type Payload = Record<string, unknown>;

const SESSION = {
	session_id: "00000000-0000-4000-8000-000000000000",
	transcript_path: "/tmp/transcript.jsonl",
	cwd: "/repo",
};

/** Claude Code: `PreToolUse` with `tool_name` + `tool_input`. */
export const claude = {
	write: (file_path: string, content = ""): Payload => ({
		...SESSION,
		hook_event_name: "PreToolUse",
		tool_name: "Write",
		tool_input: { file_path, content },
	}),
	edit: (file_path: string, new_string = "", old_string = "before"): Payload => ({
		...SESSION,
		hook_event_name: "PreToolUse",
		tool_name: "Edit",
		tool_input: { file_path, old_string, new_string, replace_all: false },
	}),
	multiEdit: (file_path: string, edits: { old_string: string; new_string: string }[]): Payload => ({
		...SESSION,
		hook_event_name: "PreToolUse",
		tool_name: "MultiEdit",
		tool_input: { file_path, edits },
	}),
	notebookEdit: (notebook_path: string, new_source = ""): Payload => ({
		...SESSION,
		hook_event_name: "PreToolUse",
		tool_name: "NotebookEdit",
		tool_input: { notebook_path, new_source, cell_id: "c1", edit_mode: "replace" },
	}),
	bash: (command: string): Payload => ({
		...SESSION,
		hook_event_name: "PreToolUse",
		tool_name: "Bash",
		tool_input: { command, description: "run a command" },
	}),
	read: (file_path: string): Payload => ({
		...SESSION,
		hook_event_name: "PreToolUse",
		tool_name: "Read",
		tool_input: { file_path },
	}),
};

/** Codex: file edits go through `apply_patch` with the patch text in `tool_input.command`. */
export const codex = {
	applyPatch: (text: string): Payload => ({
		...SESSION,
		turn_id: "turn-1",
		hook_event_name: "PreToolUse",
		tool_name: "apply_patch",
		tool_input: { command: text },
	}),
	shell: (command: string | string[]): Payload => ({
		...SESSION,
		turn_id: "turn-1",
		hook_event_name: "PreToolUse",
		tool_name: "shell",
		tool_input: { command, workdir: "/repo" },
	}),
};

/** Build a Codex patch from `[verb, path, body lines]` hunks. */
export function patch(...hunks: [string, string, string[]?][]): string {
	const out = ["*** Begin Patch"];
	for (const [verb, path, lines = []] of hunks) {
		out.push(`*** ${verb}: ${path}`, ...lines);
	}
	out.push("*** End Patch");
	return out.join("\n");
}

/** Gemini CLI: `BeforeTool` with Gemini's own tool names. */
export const gemini = {
	writeFile: (file_path: string, content = ""): Payload => ({
		...SESSION,
		hook_event_name: "BeforeTool",
		timestamp: "2026-12-20T00:00:00.000Z",
		tool_name: "write_file",
		tool_input: { file_path, content },
	}),
	replace: (file_path: string, new_string = "", old_string = "before"): Payload => ({
		...SESSION,
		hook_event_name: "BeforeTool",
		timestamp: "2026-12-20T00:00:00.000Z",
		tool_name: "replace",
		tool_input: { file_path, old_string, new_string, instruction: "change it" },
	}),
	shell: (command: string): Payload => ({
		...SESSION,
		hook_event_name: "BeforeTool",
		timestamp: "2026-12-20T00:00:00.000Z",
		tool_name: "run_shell_command",
		tool_input: { command, description: "run a command", dir_path: "." },
	}),
};

/** Copilot: camelCase payload whose `toolArgs` is a JSON-encoded string. */
export const copilot = {
	create: (path: string, file_text = ""): Payload => ({
		timestamp: 1_766_188_800_000,
		cwd: "/repo",
		toolName: "create",
		toolArgs: JSON.stringify({ path, file_text }),
	}),
	edit: (path: string, new_str = "", old_str = "before"): Payload => ({
		timestamp: 1_766_188_800_000,
		cwd: "/repo",
		toolName: "edit",
		toolArgs: JSON.stringify({ path, old_str, new_str }),
	}),
	bash: (command: string): Payload => ({
		timestamp: 1_766_188_800_000,
		cwd: "/repo",
		toolName: "bash",
		toolArgs: JSON.stringify({ command, description: "run a command" }),
	}),
	/** The VS Code-compatible form: PascalCase event name, snake_case fields, `filePath`. */
	vscodeCreate: (filePath: string, content = ""): Payload => ({
		hook_event_name: "PreToolUse",
		timestamp: 1_766_188_800_000,
		cwd: "/repo",
		tool_name: "create_file",
		tool_input: { filePath, content },
	}),
};

/** Cursor: `preToolUse` for tools, `beforeShellExecution` for the terminal. */
export const cursor = {
	write: (file_path: string, content = ""): Payload => ({
		conversation_id: "conv-1",
		generation_id: "gen-1",
		hook_event_name: "preToolUse",
		workspace_roots: ["/repo"],
		tool_name: "Write",
		tool_input: { file_path, content },
	}),
	shell: (command: string): Payload => ({
		conversation_id: "conv-1",
		generation_id: "gen-1",
		hook_event_name: "beforeShellExecution",
		workspace_roots: ["/repo"],
		command,
		cwd: "/repo",
	}),
	afterEdit: (file_path: string, new_string = ""): Payload => ({
		conversation_id: "conv-1",
		generation_id: "gen-1",
		hook_event_name: "afterFileEdit",
		workspace_roots: ["/repo"],
		file_path,
		edits: [{ old_string: "", new_string }],
	}),
};
