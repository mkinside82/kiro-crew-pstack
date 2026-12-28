---
name: pstack-principle-guard-the-context-window
description: "Use only when the user or a pstack skill names pstack-principle-guard-the-context-window. Apply when context is filling up: large outputs, long files, repeated reads, fan-out planning. Route bulk to subagents; keep summaries in the main thread, not raw payloads."
---
<!-- generated-by: kiro-crew-pstack 0.1.0-dev from cursor/plugins@3f7f415a493a, do not edit -->

# Guard the Context Window

**Why:** Context overflow degrades reasoning quality, creates compression artifacts, and halts progress.

**Pattern:**
- **Size phases and cap scope.** Limit files per phase, set turn budgets, account for mechanism costs.
