# Engineering checklist — recurring miss classes

Every round that touches this repo runs ONE script:

    node scripts/engineering-gates.mjs

It reports pass/fail for each miss class below. If the script fails, the fix is
the gate's finding — do not re-review by hand.

| # | Miss class | What it looked like | Gate |
|---|------------|---------------------|------|
| 1 | Required status checks that no workflow reports | branch protection required checks that workflows no longer report, so every PR sat on Expected — Waiting for status to be reported | scripts/check-required-checks.mjs |
| 2 | CODEOWNERS paths that no longer exist | mustBeOwned listed paths deleted in the 2026-08-21 migration, so the gate logged coverage it did not have | scripts/check-codeowners.mjs |
| 3 | Dependabot directories that no longer exist | five npm entries pointed at renamed apps, so Dependabot errored on every run | scripts/check-dependabot-config.mjs |
| 4 | Stale apps/<name> references in executable files | performance budgets and security-audit entries named dead app directories and silently no-opped | scripts/check-stale-app-refs.mjs |
| 5 | Deployment configuration drift | a new app with no deployment map entry, or an entry with no upstream | scripts/check-deploy-config.mjs |
| 6 | Hard-fail browser E2E policy and performance budgets | budgets that were never enforced against a real build | scripts/check-hard-fail-e2e.mjs, scripts/check-performance-budgets.mjs |
| 7 | Static security audit | provider keys or route handlers slipping past the audit list | scripts/security-audit.mjs |
| 8 | Broken internal links in docs and static sites | a renamed page left a dead link | scripts/check-links.mjs |

Add a row whenever a round finds a new way this repo breaks; add the check to
scripts/engineering-gates.mjs in the same PR that adds the row.
