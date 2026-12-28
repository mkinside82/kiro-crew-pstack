import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import * as V from "../tools/lib/validators.mjs";

const fx = new URL("./fixtures/", import.meta.url);
const validators = {
  lock: V.validateLock, release: V.validateRelease, manifest: V.validateManifest,
  substitutions: V.validateSubstitutions, exclude: V.validateExclude, denylist: V.validateDenylist,
  overrides: V.validateOverrides, compose: V.validateCompose, capabilities: V.validateCapabilities,
  include: V.validateInclude, adapter: V.validateAdapter,
};
// Fixture name -> substring the error list must contain (pins the reason, not just "fails").
const WHY = {
  "branch-name-commit": "/commit", "short-sha": "/commit", "upper-hex": "/commit",
  "missing-last-pstack-commit": "last_pstack_commit: required", "dotdot-path": "'..'", "absolute-path": "absolute path",
  "case-collision": "collision", "license-not-in-files": "not listed", "license-blob-mismatch": "differs",
  "extra-key": "unknown property", "bad-owner": "must be one of", "port-only-with-source": "must not have",
  "rules-without-source": "requires an upstream source", "no-rationale": "rationale: required",
  "blank-rationale": "blank rationale", "bad-regex": "invalid regex", "bad-files-regex": "invalid regex",
  "duplicate-id": "duplicate", "duplicate": "duplicate", "mapped-unverified": "requires evidence",
  "mapped-no-kiro": "requires 'kiro'", "append-no-target": "requires 'target'", "append-wrong-dir": "must be under",
  "split-no-sections": "requires 'sections'", "section-both-forms": "each section", "section-half-markers": "each section",
  "bad-op": "must be one of", "bad-class": "does not match", "bad-action": "must be one of", "blank-reason": "blank reason",
  "c5-generate": "cannot be generated", "keep-drop-overlap": "overlap", "prefix-no-name": "{name}", "prefix-colon": "{name}", "zero-cap": "max_file_bytes", "bad-mode": "does not match", "bad-scope": "must be one of",
};

for (const kind of Object.keys(validators)) {
  for (const state of ["valid", "invalid"]) {
    for (const f of readdirSync(new URL(`${kind}/${state}/`, fx))) {
      const name = f.replace(/\.json$/, "");
      test(`${kind} ${state}: ${name}`, () => {
        const errs = validators[kind](JSON.parse(readFileSync(new URL(`${kind}/${state}/${f}`, fx), "utf8")));
        if (state === "valid") return assert.deepEqual(errs, []);
        assert.ok(errs.length > 0, "expected validation errors");
        if (WHY[name]) assert.ok(errs.some((e) => e.includes(WHY[name])), `expected '${WHY[name]}' in ${JSON.stringify(errs)}`);
      });
    }
  }
}

test("committed upstream/lock.json is valid and pinned to the ADR-0004 initial values", () => {
  const lock = JSON.parse(readFileSync(new URL("../upstream/lock.json", import.meta.url), "utf8"));
  assert.deepEqual(V.validateLock(lock), []);
  assert.equal(lock.commit, "3f7f415a493a0d5d42c8a178469f0146e8e7f6a1");
  assert.equal(lock.last_pstack_commit, "aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb");
  assert.equal(lock.license.spdx, "MIT");
  assert.equal(Object.keys(lock.files).length, 643);
});
