#!/usr/bin/env node

import { recap } from "../index.js";

const args = process.argv.slice(2);
const options = {};

for (let i = 0; i < args.length; i++) {
  if (args[i] === "--days" && args[i + 1]) {
    options.days = parseInt(args[i + 1], 10);
    i++;
  } else if (args[i] === "--model" && args[i + 1]) {
    options.model = args[i + 1];
    i++;
  } else if (args[i] === "--help" || args[i] === "-h") {
    console.log(`sitrep — get a quick briefing on what happened in your git repo

Usage: recap [options]

Options:
  --days <n>     Look back N days (default: 7)
  --model <id>   Claude model to use (default: claude-sonnet-4-6)
  -h, --help     Show this help

Requires ANTHROPIC_API_KEY environment variable.`);
    process.exit(0);
  }
}

try {
  const result = await recap(options);
  console.log(result);
} catch (err) {
  console.error(`Error: ${err.message}`);
  process.exit(1);
}
