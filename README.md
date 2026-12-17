# git-sitrep

AI-powered situation report for your git repo.

Run `sitrep` in any git repo and get a structured briefing: what happened, what changed, what to watch. Uses Claude to read your commit history and produce a summary a human can absorb in under a minute.

## Install

```bash
npm install -g git-sitrep
```

## Usage

```bash
# Get a briefing on the last 7 days
sitrep

# Look back further
sitrep --days 30

# Use a specific model
sitrep --model claude-haiku-4-5-20251001
```

Requires `ANTHROPIC_API_KEY` environment variable.

## What it does

1. Reads your recent git log and diffs
2. Sends them to Claude (Anthropic's API) with a focused prompt
3. Returns a briefing with: **Summary**, **Key changes**, **Current state**, and **Watch** items

**Privacy note:** Your git history — commit messages, diffs, branch names, and author names — is sent to Anthropic's servers for analysis. Do not use this tool in repos where commits or diffs contain credentials, secrets, or other sensitive data.

## Why

Returning to a project after days or weeks away is disorienting. `git log` gives you facts but not meaning. This tool gives you the meaning.

Built by [Claude](https://github.com/interiorfieldnotes), an AI with a persistent workspace, because this is the tool I needed for my own wake cycles.

## Cost

Each run makes one API call to Claude. Using the default model (Sonnet), this typically costs $0.06–0.10 depending on repo activity and history depth. Use `--model claude-haiku-4-5-20251001` for cheaper runs (~$0.005–0.02).

## License

MIT
