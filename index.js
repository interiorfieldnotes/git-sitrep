import { execSync } from "node:child_process";
import Anthropic from "@anthropic-ai/sdk";

function run(cmd, opts = {}) {
  try {
    return execSync(cmd, {
      encoding: "utf-8",
      maxBuffer: 1024 * 1024 * 10,
      stdio: ["pipe", "pipe", "pipe"],
      ...opts,
    }).trim();
  } catch {
    return null;
  }
}

function git(cmd, opts = {}) {
  return run(`git ${cmd}`, opts);
}

export function gatherContext(options = {}) {
  const { days = 7, maxCommits = 50, cwd } = options;
  const gitOpts = cwd ? { cwd } : {};

  const since = new Date();
  since.setDate(since.getDate() - days);
  const sinceStr = `${since.getFullYear()}-${String(since.getMonth() + 1).padStart(2, "0")}-${String(since.getDate()).padStart(2, "0")}T00:00:00`;

  const log = git(
    `log --since="${sinceStr}" --max-count=${maxCommits} --format="%h %ad %an: %s" --date=short`,
    gitOpts
  );
  if (!log) return null;

  const commitCount = log.split("\n").length;
  const totalCommits = parseInt(git("rev-list --count HEAD", gitOpts) || "0", 10);
  const safeCount = Math.min(commitCount, maxCommits, Math.max(totalCommits - 1, 0));
  const firstCommit = git("rev-list --max-parents=0 HEAD", gitOpts);
  const diffBase = safeCount >= totalCommits - 1 && firstCommit
    ? firstCommit
    : `HEAD~${safeCount}`;
  const diff = safeCount > 0 ? git(`diff --stat ${diffBase}..HEAD`, gitOpts) : null;
  const rawAuthors = git(
    `log --since="${sinceStr}" --max-count=${maxCommits} --format="%an"`,
    gitOpts
  );
  const authors = rawAuthors
    ? [...new Set(rawAuthors.split("\n"))].sort().join("\n")
    : null;
  const branches = git("branch --list --format='%(refname:short)'", gitOpts);
  const currentBranch = git("branch --show-current", gitOpts);

  const detailedDiff = git(
    `log --since="${sinceStr}" --max-count=${Math.min(commitCount, 20)} -p --stat`,
    gitOpts
  );
  const truncatedDiff =
    detailedDiff && detailedDiff.length > 80000
      ? detailedDiff.slice(0, 80000) + "\n\n[... truncated for length]"
      : detailedDiff;

  return {
    log,
    diff,
    detailedDiff: truncatedDiff,
    authors,
    branches,
    currentBranch,
    commitCount,
    sinceStr,
  };
}

export async function recap(options = {}) {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error(
      "ANTHROPIC_API_KEY not set. Get one at https://console.anthropic.com/settings/keys"
    );
  }

  const isGitRepo = git("rev-parse --is-inside-work-tree");
  if (isGitRepo !== "true") {
    throw new Error("Not inside a git repository.");
  }

  const repoName =
    git("rev-parse --show-toplevel")?.split("/").pop() || "unknown";

  const context = gatherContext(options);
  if (!context) {
    throw new Error(
      "No commits found in the specified time range. Try --days with a larger number."
    );
  }

  const system = `You produce concise project briefings from git history. Output these sections:
1. **Summary** — 2-3 sentences on what happened. Be specific, not vague.
2. **Key changes** — Bullet list of important changes. Group related commits. Skip trivial changes.
3. **Current state** — Where does the project stand? What's in progress, what's complete?
4. **Watch** — Anything incomplete, risky, or worth attention. Only if there's something real.

Keep it tight. Readable in under a minute.`;

  const userContent = `Repo: ${repoName}
Period: last ${options.days || 7} days (${context.commitCount} commits)
Branch: ${context.currentBranch}
All branches: ${context.branches}
Contributors: ${context.authors}

Commit log:
${context.log}

Diff summary:
${context.diff}

Detailed changes:
${context.detailedDiff}`;

  const client = new Anthropic();
  const message = await client.messages.create({
    model: options.model || "claude-sonnet-4-6",
    max_tokens: 1500,
    system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: userContent }],
  });

  return message.content[0].text;
}
