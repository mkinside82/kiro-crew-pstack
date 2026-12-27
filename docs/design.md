# Initial design

Source: cursor/plugins, pstack directory. Reference: chhoumann/orca-pstack (independent port). The reference is not a required dependency.

1. Detect changes to upstream pstack via read-only GitHub API.
2. Pin the upstream revision and preserve license notices.
3. Generate Kiro Crew artifacts using deterministic adapters.
4. Validate structure, references and runtime behavior; fail closed on unsupported capabilities.
5. Propose updates for review; publish only validated revisions.

Conductor owns execution coordination; Poteto Mode selects playbooks. Avoid duplicate orchestration. Confirm native capabilities before mapping. Initial monitoring is read-only and does not install or run upstream code. Runtime integration, pinning, generation and release are not implemented yet.
