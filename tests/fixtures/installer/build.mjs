// Regenerates tests/fixtures/installer/release-{1.0.0,1.1.0}. Run: node tests/fixtures/installer/build.mjs
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildRelease, SPEC_V1, SPEC_V2 } from "../../installer/helpers.mjs";
const here = path.dirname(fileURLToPath(import.meta.url));
buildRelease(path.join(here, "release-1.0.0"), "1.0.0", SPEC_V1);
buildRelease(path.join(here, "release-1.1.0"), "1.1.0", SPEC_V2);
