import path from "node:path";

/** Absolute path of the repository root (tests/tooling/helpers -> repo). */
export const ROOT = path.resolve(import.meta.dirname, "../../..");

/** Absolute path of a file inside the repository. */
export function fromRoot(...parts: string[]): string {
	return path.resolve(ROOT, ...parts);
}
