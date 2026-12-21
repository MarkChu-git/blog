/**
 * Compile a regular expression that comes from one of our own committed configuration files
 * (Renovate package patterns, Lighthouse URL patterns, the bundle budget's forbidden strings). The
 * input is repository content reviewed in a pull request, never user input, so the ReDoS warning of
 * the generic Semgrep rule does not apply. This is the only place that needs the suppression.
 */
export function compile(pattern: string, flags = "u"): RegExp {
	// nosemgrep: javascript.lang.security.audit.detect-non-literal-regexp.detect-non-literal-regexp
	return new RegExp(pattern, flags);
}
