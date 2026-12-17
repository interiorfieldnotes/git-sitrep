import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gatherContext } from "./index.js";

function setupRepo(dir) {
  const run = (cmd) => execSync(cmd, { cwd: dir, encoding: "utf-8" });
  run("git init");
  run('git config user.name "Alice"');
  run('git config user.email "alice@test.com"');
  return run;
}

function commit(run, message, file = "file.txt", content = message) {
  run(`echo "${content}" >> ${file}`);
  run(`git add ${file}`);
  run(`git commit -m "${message}"`);
}

describe("gatherContext", () => {
  let dir;
  let run;

  before(() => {
    dir = mkdtempSync(join(tmpdir(), "sitrep-test-"));
    run = setupRepo(dir);
    commit(run, "initial commit");
    commit(run, "add feature X", "feature.txt", "feature code");
    commit(run, "fix bug in feature X", "feature.txt", "bug fix");
  });

  after(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("returns structured context from a repo", () => {
    const ctx = gatherContext({ days: 30, cwd: dir });
    assert.ok(ctx, "should return non-null context");
    assert.ok(ctx.log, "should have log");
    assert.ok(ctx.authors, "should have authors");
    assert.ok(ctx.currentBranch, "should have current branch");
    assert.equal(ctx.commitCount, 3);
  });

  it("includes commit messages in log", () => {
    const ctx = gatherContext({ days: 30, cwd: dir });
    assert.ok(ctx.log.includes("initial commit"));
    assert.ok(ctx.log.includes("add feature X"));
    assert.ok(ctx.log.includes("fix bug in feature X"));
  });

  it("deduplicates authors", () => {
    const ctx = gatherContext({ days: 30, cwd: dir });
    assert.equal(ctx.authors, "Alice");
  });

  it("respects maxCommits", () => {
    const ctx = gatherContext({ days: 30, maxCommits: 2, cwd: dir });
    assert.equal(ctx.commitCount, 2);
  });

  it("returns today's commits with days=0", () => {
    const ctx = gatherContext({ days: 0, cwd: dir });
    assert.ok(ctx, "days=0 returns today's commits via git --since");
  });

  it("has diff information", () => {
    const ctx = gatherContext({ days: 30, cwd: dir });
    assert.ok(ctx.diff, "should have diff stats");
    assert.ok(ctx.detailedDiff, "should have detailed diff");
  });
});

describe("gatherContext with single commit", () => {
  let dir;

  before(() => {
    dir = mkdtempSync(join(tmpdir(), "sitrep-single-"));
    const run = setupRepo(dir);
    commit(run, "only commit");
  });

  after(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("handles single-commit repos without crashing", () => {
    const ctx = gatherContext({ days: 30, cwd: dir });
    assert.ok(ctx, "should return context");
    assert.equal(ctx.commitCount, 1);
  });
});

describe("gatherContext with multiple authors", () => {
  let dir;

  before(() => {
    dir = mkdtempSync(join(tmpdir(), "sitrep-authors-"));
    const run = setupRepo(dir);
    commit(run, "alice commit");
    run('git config user.name "Bob"');
    run('git config user.email "bob@test.com"');
    commit(run, "bob commit", "bob.txt", "bob was here");
    run('git config user.name "Alice"');
    run('git config user.email "alice@test.com"');
    commit(run, "alice again", "alice2.txt", "alice returns");
  });

  after(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("lists unique authors sorted", () => {
    const ctx = gatherContext({ days: 30, cwd: dir });
    assert.equal(ctx.authors, "Alice\nBob");
  });

  it("counts all commits", () => {
    const ctx = gatherContext({ days: 30, cwd: dir });
    assert.equal(ctx.commitCount, 3);
  });
});
