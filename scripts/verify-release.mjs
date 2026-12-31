import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const head = git("rev-parse", "HEAD");
const tag = "v" + JSON.parse(readFileSync("package.json", "utf8")).version;

assert.equal(git("branch", "--show-current"), "main");
assert.equal(
  git("status", "--porcelain"),
  "",
  "Commit all changes before verifying",
);
assert.equal(
  git("ls-remote", "origin", "refs/heads/main").split(/\s+/)[0],
  head,
);
const checklist = readFileSync("docs/V2.0.0-IMPLEMENTATION.md", "utf8");

const repository = "Shubham062004/ChitkaraConnect";
async function github(path) {
  const r = await fetch(
    "https://api.github.com/repos/" + repository + "/actions/" + path,
    {
      headers: {
        Accept: "application/vnd.github+json",
        "Cache-Control": "no-cache",
      },
    },
  );
  if (!r.ok)
    throw new Error("Could not check GitHub status (" + r.status + ")");
  return r.json();
}
const { workflow_runs: runs } = await github(
  "workflows/verify.yml/runs?branch=main&event=push&head_sha=" + head,
);
const run = runs.find(
  (item) => item.head_sha === head && item.head_branch === "main",
);
assert.ok(
  run && run.status === "completed" && run.conclusion === "success",
  "Latest Verify push must pass for HEAD",
);
const { jobs } = await github("runs/" + run.id + "/jobs");
for (const name of ["App checks", "Secret scan"])
  assert.ok(
    jobs.some((job) => job.name === name && job.conclusion === "success"),
    name + " must pass",
  );
assert.ok(
  jobs.every((job) => job.conclusion === "success"),
  "Every job must pass",
);
const deployment = JSON.parse(readFileSync(0, "utf8"));
assert.equal(deployment.target, "production");
assert.equal(deployment.readyState, "READY");
assert.equal(
  deployment.gitSource?.sha ?? deployment.meta?.githubCommitSha,
  head,
);
assert.ok(deployment.alias.includes("chitkaraconnect.vercel.app"));
console.log("Verified GitHub and Vercel for", head);
assert.match(checklist, /^- \[x\] /m);
assert.doesNotMatch(checklist, /^- \[ \] /m, "Open V2 acceptance tasks");
assert.equal(tag, "v2.0.0", "Release requires the V2 package version");
console.log("Release checks passed for", tag, head);
