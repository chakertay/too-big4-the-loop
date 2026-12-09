// The skills this package ships, grouped by the layer of the method they belong to.
export const LAYERS = [
  {
    name: "Specification and planning",
    skills: {
      grilling: "Interview round by round until every decision in a plan is settled",
      "grill-me": "User-invoked entry point to grilling",
      "write-intent": "Grill a raw request into an intent in the author's own words, with evidence from sub-agents",
      "review-intent": "Check an intent against the twelve-question checklist; one comment per no, never an edit",
      "sdlc-to-spec": "Accepted intent to a reviewed spec, open decisions settled in a grill",
      "sdlc-plan": "Accepted spec to an implementation plan: facts, steps, PR slices, delivery order",
      "plan-to-tickets": "Accepted plan to one tracker issue per PR, with blockers and labels",
    },
  },
  {
    name: "Orchestration",
    skills: {
      "build-layer": "Start one build session per ready issue of the current layer; gate the next layer",
      integrate: "Keep an integration branch holding every open plan PR, for combined CI",
    },
  },
  {
    name: "Execution",
    skills: {
      "build-pr": "One planned issue to a verified draft PR: tests first, increments, self-review, handover",
      "fix-ci": "Make a red CI run green without weakening anything; stop after a set number of rounds",
      "resolve-review": "Check a reviewer's requested changes, get verdicts approved, then apply them",
    },
  },
  {
    name: "Verification",
    skills: {
      "prove-tests-fail": "Find the production line that makes each new test fail",
      "sibling-paths": "List every other path into the state a change touches, and check each",
      "verify-on-preview": "Verify a change criterion by criterion and post the proof on the PR",
    },
  },
  {
    name: "Delivery",
    skills: {
      "pr-description": "A reviewer-first PR description with an honest test plan",
      "pr-code-summary": "A self-contained code walkthrough a reviewer can read without the diff",
    },
  },
];

export const SKILLS = LAYERS.flatMap((l) => Object.keys(l.skills));

// Skills that read another skill's files, so `add` installs both.
export const REQUIRES = {
  "grill-me": ["grilling"],
  "review-intent": ["write-intent"],
};

// Installed by `init` into docs/factory/ (the config template is written separately).
export const TEMPLATES = [
  "intent.md",
  "spec.md",
  "plan.md",
  "decision-log.md",
  "layer-map.md",
  "merge-strategy.md",
  "review-resolution.md",
  "issue-tracker.md",
  "verification-playbook.md",
];

export const HOOK_MATCHER = "Edit|Write|MultiEdit|NotebookEdit|Bash|PowerShell";
export const HOOK_COMMAND = 'node "$CLAUDE_PROJECT_DIR/.claude/hooks/guard.cjs"';
