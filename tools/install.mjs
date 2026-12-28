#!/usr/bin/env node
import { main } from "./installer/cli.mjs";
process.exitCode = main(process.argv.slice(2));
