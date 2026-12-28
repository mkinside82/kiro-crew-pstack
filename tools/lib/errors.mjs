// One stop format for sync/generate/validate/install (ADR-0005): STOP <code-name>: <reason> [<where>]
export const CODES = {
  unsupported: { exit: 2, name: "unsupported-input" },
  validation: { exit: 3, name: "validation-failure" },
  drift: { exit: 3, name: "generated-drift" },
  network: { exit: 4, name: "network-failure" },
  internal: { exit: 1, name: "internal-error" },
};

export class Stop extends Error {
  constructor(kind, reason, where = "") {
    super(reason);
    this.kind = kind;
    this.reason = reason;
    this.where = where;
  }
  get exit() { return CODES[this.kind].exit; }
  line() { return `STOP ${CODES[this.kind].name}: ${this.reason}${this.where ? ` [${this.where}]` : ""}`; }
}
