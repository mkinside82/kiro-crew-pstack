# ADR-0012: Rollback

- Status: Accepted (R2, 2026-12-28; revised per review m9, M6)
- Date: 2026-12-28

## Context

Facts:
- A bad upstream sync or a bad adapter change reaches users only through a release and an installer run (0008, 0011).
- Rollback is needed at three places: the repo, a published release, and an installed machine.
- Git history preserves the lock and generated tree together (0004, 0008).

## Decision

1. **Repo level.** Rolling back a sync is `git revert` of the sync PR's merge commit. Because lock, rules and `generated/` change together in one PR, one revert restores a consistent state. `generate --check` must pass after the revert; this is a CI job on `main`.
2. **Release level.** Releases are immutable tags `vMAJOR.MINOR.PATCH` (this repo's own version, independent of upstream's). A bad release is never edited or force-moved. Fix by publishing a new patch release (revert + tag) and marking the bad one as withdrawn in `CHANGES.md` and the release notes. Pre-change snapshot tags are encouraged before large changes (maintainer preference).
3. **Machine level.** Before any `install` or `update` mutation, the installer copies every file it is about to replace or delete into `backups/<run-id>/` and writes `backups/<run-id>/manifest.before.json`. `node tools/install.mjs rollback [--to <run-id>]` restores those files and the previous manifest, verifying hashes. Rollback only touches paths listed in the manifests involved; it never touches foreign files.
4. Keep the last 3 backups by default; older ones are pruned only by an explicit `prune` command, never automatically during update.
5. `uninstall` is rollback to the empty state: remove manifest-listed, hash-matching files; leave modified files and report them.
6. Rollback interacts with `pin` (0011): `rollback` restores the previous manifest including its `pinned` field. A crash between the skills rename set and the agents rename set leaves a `partial-install` state (manifest not written, 0011); `rollback` restores from that run's backup and `doctor` reports the state before that.
7. If a run fails midway, the installer attempts an automatic restore from the backup of that run, then exits non-zero. If that restore also fails, it prints the backup path and stops; it does not retry destructively.

## Consequences

- Positive: both the source tree and a user's machine can return to a known state with one command each.
- Negative: backups cost disk space (text files, small).
- Limitation: rollback restores files, not agent memory or sessions that already used the new content.

## Alternatives

- Symlink-swap of release directories: instant rollback, but Crew behavior with symlinked skill directories is unverified and path rules in 0003 reject symlinks in inputs; avoided.
- No machine-level rollback, reinstall old release: simpler, but fails if the old archive is unavailable and loses local-modified-file handling.

## Open items

Unverified premises that remain open after acceptance. Each needs a Kiro Crew test or an owner action; none is assumed true.

- Whether Crew keeps working while files are swapped during an update (tested in the spike by running an update against a live Crew home).
