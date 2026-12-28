// Minimal JSON-Schema-style validator (subset). No external dependencies.
// Supported keywords: type, enum, const, pattern, minLength, minimum, minItems,
// uniqueItems, items, required, properties, additionalProperties (false | schema),
// patternProperties is NOT supported; use additionalProperties with a schema plus
// a `propertyNames` pattern. Unknown keywords throw, so a typo in a schema fails loudly.
const KNOWN = new Set([
  "$comment", "title", "description", "type", "enum", "const", "pattern", "minLength",
  "minimum", "minItems", "uniqueItems", "items", "required", "properties",
  "additionalProperties", "propertyNames",
]);

function typeOf(v) {
  if (v === null) return "null";
  if (Array.isArray(v)) return "array";
  if (Number.isInteger(v)) return "integer";
  return typeof v;
}

function typeMatches(want, v) {
  const got = typeOf(v);
  return got === want || (want === "number" && got === "integer");
}

/** @returns {string[]} error strings of the form "<json-pointer>: <message>"; empty means valid. */
export function validateSchema(schema, value, at = "") {
  const errs = [];
  for (const k of Object.keys(schema)) {
    if (!KNOWN.has(k)) throw new Error(`unsupported schema keyword: ${k}`);
  }
  const here = at || "/";
  if (schema.type !== undefined) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!types.some((t) => typeMatches(t, value))) {
      return [`${here}: expected ${types.join("|")}, got ${typeOf(value)}`];
    }
  }
  if (schema.const !== undefined && value !== schema.const) errs.push(`${here}: must equal ${JSON.stringify(schema.const)}`);
  if (schema.enum && !schema.enum.includes(value)) errs.push(`${here}: must be one of ${schema.enum.join(", ")}`);
  if (typeof value === "string") {
    if (schema.pattern && !new RegExp(schema.pattern, "u").test(value)) errs.push(`${here}: does not match ${schema.pattern}`);
    if (schema.minLength !== undefined && value.length < schema.minLength) errs.push(`${here}: shorter than ${schema.minLength}`);
  }
  if (typeof value === "number" && schema.minimum !== undefined && value < schema.minimum) errs.push(`${here}: below minimum ${schema.minimum}`);
  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) errs.push(`${here}: fewer than ${schema.minItems} items`);
    if (schema.uniqueItems && new Set(value.map((x) => JSON.stringify(x))).size !== value.length) errs.push(`${here}: items not unique`);
    if (schema.items) value.forEach((x, i) => errs.push(...validateSchema(schema.items, x, `${at}/${i}`)));
  }
  if (typeOf(value) === "object") {
    for (const r of schema.required ?? []) if (!(r in value)) errs.push(`${at}/${r}: required`);
    const props = schema.properties ?? {};
    for (const [k, v] of Object.entries(value)) {
      if (schema.propertyNames && !new RegExp(schema.propertyNames.pattern, "u").test(k)) errs.push(`${at}/${k}: key does not match ${schema.propertyNames.pattern}`);
      if (k in props) errs.push(...validateSchema(props[k], v, `${at}/${k}`));
      else if (schema.additionalProperties === false) errs.push(`${at}/${k}: unknown property`);
      else if (typeof schema.additionalProperties === "object") errs.push(...validateSchema(schema.additionalProperties, v, `${at}/${k}`));
    }
  }
  return errs;
}
