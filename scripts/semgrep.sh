#!/usr/bin/env bash
# Static analysis with Semgrep: our own rules (.semgrep/site.yml) plus Semgrep's registry packs
# for TypeScript, React, XSS, secrets, OWASP and CWE Top 25. Any finding fails the run.
# Needs `semgrep` on PATH (pip install semgrep) and network access to semgrep.dev.
set -euo pipefail
exec semgrep scan \
	--metrics=off \
	--error \
	--config .semgrep/site.yml \
	--config p/default \
	--config p/typescript \
	--config p/react \
	--config p/javascript \
	--config p/security-audit \
	--config p/secrets \
	--config p/owasp-top-ten \
	--config p/xss \
	--config p/cwe-top-25 \
	"$@"
