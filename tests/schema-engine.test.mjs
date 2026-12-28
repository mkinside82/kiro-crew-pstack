import { test } from "node:test";
import assert from "node:assert/strict";
import { validateSchema } from "../tools/lib/schema.mjs";

test("type, required, enum, pattern, items, additionalProperties", () => {
  const s = { type: "object", required: ["a"], additionalProperties: false,
    properties: { a: { type: "string", pattern: "^x" }, b: { type: "array", items: { type: "integer", minimum: 1 }, minItems: 1 }, c: { enum: [1, 2] } } };
  assert.deepEqual(validateSchema(s, { a: "xy", b: [1], c: 2 }), []);
  assert.ok(validateSchema(s, {}).some((e) => e.includes("required")));
  assert.ok(validateSchema(s, { a: "y" }).some((e) => e.includes("/a")));
  assert.ok(validateSchema(s, { a: "x", b: [0] }).some((e) => e.includes("/b/0")));
  assert.ok(validateSchema(s, { a: "x", b: [] }).some((e) => e.includes("fewer")));
  assert.ok(validateSchema(s, { a: "x", z: 1 }).some((e) => e.includes("unknown property")));
  assert.ok(validateSchema(s, { a: "x", c: 3 }).some((e) => e.includes("one of")));
  assert.ok(validateSchema(s, []).some((e) => e.includes("expected object")));
});

test("an unsupported schema keyword throws instead of being ignored", () => {
  assert.throws(() => validateSchema({ oneOf: [] }, 1), /unsupported schema keyword/);
});
