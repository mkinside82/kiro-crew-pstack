import { COMMANDS } from "./commands.mjs";
import { checkNode, makeContext } from "./context.mjs";
import { EXIT, Stop } from "./util.mjs";

const VALUE = { "--release": "release", "--source": "source", "--prefix": "prefix", "--crew-home": "crewHome", "--state-dir": "stateDir", "--project": "project", "--crew-bin": "crewBin", "--to": "to", "--keep": "keep" };
const FLAG = { "--dry-run": "dryRun", "--json": "json", "--unpin": "unpin", "--allow-unverified-source": "allowUnverifiedSource" };

export const USAGE = `usage: node tools/install.mjs <install|update|status|doctor|uninstall|adopt|pin|rollback|prune> [options]
  --source <dir>     unpacked release (default: generated/)   --release <v>   expected release
  --prefix <dir>     use <dir> as HOME, Crew home and state home (tests)
  --crew-home <dir>  --state-dir <dir>  --project <dir>  --crew-bin <path>
  --allow-unverified-source  skip the release.json vs upstream/lock.json check (no lock beside --source)
  adopt <managed file>  accept the file's current content as installed (drops its .pstack-new)
  --dry-run  --json  pin <version> | pin --unpin  rollback [--to <run-id>]  prune [--keep N]`;

export function parseArgs(argv) {
  const opts = { args: [] }; let cmd = null;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (VALUE[a]) { if (i + 1 >= argv.length) throw new Stop(2, "usage", `${a} needs a value`); opts[VALUE[a]] = argv[++i]; }
    else if (FLAG[a]) opts[FLAG[a]] = true;
    else if (a.startsWith("--")) throw new Stop(2, "usage", `unknown option ${a}`);
    else if (!cmd) cmd = a; else opts.args.push(a);
  }
  if (opts.keep !== undefined) {
    opts.keep = Number(opts.keep);
    if (!Number.isInteger(opts.keep) || opts.keep < 0) throw new Stop(2, "usage", "--keep needs a non-negative integer");
  }
  return { cmd, opts };
}

export function main(argv, env = process.env, log = console.log) {
  try {
    checkNode();
    const { cmd, opts } = parseArgs(argv);
    if (!cmd || !COMMANDS[cmd]) { console.error(USAGE); return cmd ? EXIT.unsafe : EXIT.unsafe; }
    const ctx = makeContext(opts, env);
    return COMMANDS[cmd](ctx, opts, log);
  } catch (e) {
    if (e instanceof Stop) {
      console.error(`STOP ${e.stopName}: ${e.message}${e.where ? ` [${e.where}]` : ""}`);
      return e.code;
    }
    console.error(`STOP internal: ${e.stack ?? e}`);
    return EXIT.internal;
  }
}
