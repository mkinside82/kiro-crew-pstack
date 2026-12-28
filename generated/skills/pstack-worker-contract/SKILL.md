---
name: pstack-worker-contract
description: Use only when a pstack skill or the user names pstack-worker-contract. Rules for every helper started by pstack-poteto-mode, including the helper cap and the PR format.
---
<!-- generated-by: kiro-crew-pstack 0.1.0-dev from port-only, do not edit -->

# pstack worker contract

Read this when you start a helper agent or when a kickoff names it. The Poteto Mode worker rules (`pstack-poteto-mode/worker.md`) apply too.

- Precedence: Kiro Crew approvals and sandbox rules, then the `kirocrew-worker` prompt and the item's `acceptance`, then this contract, then playbook text.
- At most 3 helpers run at the same time. Helpers do not start helpers. The item brief may set the cap to 0, and then you start none.
- Every `spawn_run` for arena, interrogate and swarm sets `max_turns`.
- A credit or free-tier limit named by the user or the item is a hard stop for new helpers.
- `isolate: "worktree"` starts at HEAD without uncommitted changes. Commit work in progress to a throwaway branch before a fan-out.
- Verification is done by a helper that did not write the code. There is no read-only parameter, so a verifier's brief says it must not write.
- The helper's brief starts with the goal and ends with what to report. File pointers, not inlined context.
