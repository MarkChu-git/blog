import { spawnSync } from "node:child_process";

export interface RunResult {
	status: number | null;
	stdout: string;
	stderr: string;
}

export interface RunOptions {
	cwd?: string;
	input?: string;
	env?: NodeJS.ProcessEnv;
	timeout?: number;
}

/**
 * Environment with every inherited GIT_* variable removed, so a surrounding git hook cannot leak
 * in.
 */
export function cleanEnv(extra: NodeJS.ProcessEnv = {}): NodeJS.ProcessEnv {
	const env: NodeJS.ProcessEnv = {};
	for (const [key, value] of Object.entries(process.env)) {
		if (!key.startsWith("GIT_")) {
			env[key] = value;
		}
	}
	return { ...env, ...extra };
}

/** Run a command synchronously and return its exit status and captured output. */
export function run(command: string, args: string[], options: RunOptions = {}): RunResult {
	const result = spawnSync(command, args, {
		cwd: options.cwd,
		input: options.input,
		encoding: "utf8",
		env: options.env ?? cleanEnv(),
		timeout: options.timeout ?? 60_000,
	});
	return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

/** True when `binary` can be started (checks `--version`, or the given probe args). */
export function hasBinary(binary: string, probe: string[] = ["--version"]): boolean {
	const result = spawnSync(binary, probe, { encoding: "utf8", timeout: 20_000 });
	return result.error === undefined && result.status === 0;
}
