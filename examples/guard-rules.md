# Example: guard rules beyond the defaults

The guard (`.claude/hooks/guard.cjs`) reads its rules from the `guard` section of
`factory.config.json`. These are rules worth copying, with what each catches. The
hook tests each simple command of a shell line (split on `&&`, `||`, `;`, `|` and
newlines, heredoc bodies removed) against `pattern`, then `unless`.

## Typecheck from the wrong place

A monorepo with no root `typecheck` script, where agents keep running one:

```json
{
  "pattern": "^npm\\s+run\\s+typecheck\\b",
  "unless": "(--workspace|\\s-w\\s)",
  "cwd": ".",
  "reason": "There is no typecheck script at the root. Run npm run typecheck --workspace=<ws>."
}
```

A workspace whose bare `tsc` picks up a config that includes test files:

```json
{
  "pattern": "^(npx\\s+)?tsc\\b",
  "unless": "(-p|--project)\\s",
  "cwd": "api/",
  "reason": "Bare tsc here picks up the wrong config. Run npx tsc -p api/tsconfig.ci.json --noEmit from the root."
}
```

## A production deployment from a cloud agent

The guard this package grew from also parsed a hosted backend's CLI to work out
which deployment each call acted on (an explicit flag, then a deploy-key
variable, then the configured deployment) and denied every call that would
change production from a cloud session, while allowing a short list of reads.
That parser was specific to one CLI, so it is not shipped. A regex rule covers
the common cases; it will miss a deployment chosen through an environment
variable set earlier in the session:

```json
{
  "pattern": "^npx\\s+<your-cli>\\b.*\\s--prod\\b",
  "unless": "^npx\\s+<your-cli>\\s+(data|logs)\\b",
  "cloudOnly": true,
  "reason": "A cloud agent only reads production. Run this against the PR's preview deployment instead."
}
```

Prefer an account-level control where one exists: a cloud agent's token that
cannot write to production is a boundary; this hook is not.

## Printing secrets into the transcript

A CLI that lists environment variables with their values:

```json
{
  "pattern": "^npx\\s+<your-cli>\\s+env\\s+list\\b",
  "unless": "--names-only",
  "action": "ask",
  "reason": "env list prints secret values into the transcript. Use --names-only, or read one variable's length."
}
```

## Files only a person edits

```json
"protectedPaths": [
  { "path": "infra/", "reason": "infrastructure is owned by the platform team" },
  { "path": "src/auth/", "reason": "auth changes need the security owner", "cloudAction": "deny" },
  { "path": "docs/site-map/", "action": "deny", "reason": "build agents describe flow changes in the PR proof instead" }
]
```
