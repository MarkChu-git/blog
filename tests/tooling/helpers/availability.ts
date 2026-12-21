/**
 * Tests that need an external program (gitleaks, actionlint, shellcheck, semgrep) skip on a machine
 * that does not have it, with a warning that names what to install. The CI `tooling` job sets
 * `TOOLING_REQUIRE_BINARIES=1`, which turns that skip into a failure: there the programs are
 * installed, so a missing one means the job is broken, not that the checks may be dropped.
 */
export function requireBinaryOrSkip(available: boolean, label: string, hint: string): boolean {
	if (available) {
		return true;
	}
	const message = `${label} is not available (${hint}).`;
	if (process.env.TOOLING_REQUIRE_BINARIES === "1") {
		throw new Error(`${message} TOOLING_REQUIRE_BINARIES=1 forbids skipping these tests.`);
	}
	console.warn(`SKIPPED ${message} Set TOOLING_REQUIRE_BINARIES=1 to fail instead.`);
	return false;
}
