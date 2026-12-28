# Sync workflow fix: `artifact rejected: path not allowed: artifact/deleted.txt`

Run: https://github.com/mkinside82/kiro-crew-pstack/actions/runs/52246823018 (job `sync`, step "Collect changes into artifact").

## Cause

- The sync engine reported **no change**: `sync ok: 92 generated files, diff vs disk +0 ~0 -0 (no changes)`. `npm test`, `validate` and `generate --check` passed. Upstream had not moved (target 3f7f415, same as the lock) and there is no CI-only diff (no OS, EOL or mode difference).
- The "change" was the collector's own output. The step created `artifact/` and `artifact/deleted.txt` (empty) **inside the checkout**, then ran `git ls-files --others --exclude-standard`. The repo has no `.gitignore`, so `artifact/deleted.txt` was listed as an untracked file, counted (`n=1`), copied under `artifact/files/artifact/...`, and `verify-artifact.sh` rejected the path.
- So `deleted.txt` was not rejected because of a deletion. Its allowlist and apply logic already handled deletions correctly (`check_path` per line in verify, `no_symlink_path` + `rm -f` in apply). Two latent bugs sat next to it:
  - `git ls-files --modified` also lists files deleted from the work tree, so a real deletion would have failed `cp` (`set -e`) before reaching `deleted.txt`.
  - The inline step could not be tested.

## Fix

- New `.github/scripts/collect-artifact.sh <out>`: the collection logic moved out of `sync.yml` so it can be tested.
  - `sync.yml` now passes `$RUNNER_TEMP/artifact` (outside the checkout). The script also excludes the out dir by pathspec if it is inside the repo.
  - Files that no longer exist are skipped in the modified/others loop. They are recorded once, via `git ls-files --deleted`, in `deleted.txt`.
  - It still runs `verify-artifact.sh` and writes `changed=` to `$GITHUB_OUTPUT`.
- `sync.yml`: the Upload step reads `${{ runner.temp }}/artifact`. `open-pr` is unchanged (downloads to `artifact/` and applies it, as before).
- Portability only, no rule change: `verify-artifact.sh` / `apply-artifact.sh` no longer use GNU-only `stat -c`, `find -printf`, `find -quit`, `cp --no-dereference` (now `wc -c`, `-print0`, `| head -n 1`, `cp -P`). This lets the tests run on macOS as well as Linux. The Linux behaviour is the same.
- **Allowlist not loosened.** `generated/**`, `upstream/lock.json`, `NOTICE.md`, `LICENSE-upstream-pstack` only; `.github/**` and `tools/**` forbidden; no symlinks; `..`/absolute paths rejected. Every `deleted.txt` line goes through the same `check_path`, in both the sync job and `open-pr`.

## Tests

`tests/sync/artifact-scripts.test.mjs` (13 cases, throwaway git repos):

- no changes with the artifact dir inside and outside the repo -> `changed=false` (the regression; with the in-repo dir left behind it reproduced the exact CI error before the fix)
- modify + add + delete -> collected, verified, and applied on a clean checkout (file removed)
- deletion only -> valid
- stray file outside the allowlist -> collection fails
- verify rejects: `deleted.txt` entries under `.github/`, under `tools/`, with `..`, absolute, one bad line among good ones; a symlink under `files/`; a file outside the allowlist
- apply refuses to delete through a symlinked directory

Result: `npm test` 205 pass, 0 fail. `.github/scripts/lint-workflows.sh` ok.

## Not verified

- The workflow was not run on GitHub (`gh workflow run` not used; another worker will confirm). The real runner (Ubuntu, GNU tools) is untested with the changed scripts; locally they ran under macOS bash 5.3 / BSD tools only.
- `open-pr` (branch push, `gh pr create`) has still never run, so the path after a real change is unproven. In particular `GITHUB_TOKEN` PR creation may need the repo setting "Allow GitHub Actions to create pull requests".
- Whether stray untracked files from `npm test` could appear on the runner: none appeared in this run, and the verifier would fail closed on them.
