#!/usr/bin/env node
/**
 * no_done_while_red.mjs — Windows-safe Stop hook for Loose Ends OS (Node.js, zero dependencies).
 *
 * Reads JSON from stdin (defaults safely if empty). Uses workspacePaths[0] || process.cwd().
 * Checks `git status --porcelain`; if the worktree is clean OR executionNum >= 3, prints
 * {"decision":"stop"} and exits 0. Otherwise runs `npm run typecheck` and `npm test`
 * (shell: true on Windows). If both exit 0, prints {"decision":"stop"}; on any non-zero
 * exit, prints {"decision":"continue","reason": ...} with the last 1500 chars of output
 * and exits 0.
 *
 * Usage:
 *   echo '{"workspacePaths":["."],"executionNum":1}' | node .agents/hooks/no_done_while_red.mjs
 */
import fs from 'node:fs';
import { execSync } from 'child_process';

function readStdinJson() {
  try {
    const raw = fs.readFileSync(process.stdin.fd, 'utf8');
    if (!raw.trim()) return {};
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function tail(text, n = 1500) {
  if (!text) return '(no output)';
  return text.length > n ? text.slice(-n) : text;
}

const event = readStdinJson();
const workspacePath = (event.workspacePaths && event.workspacePaths[0]) || process.cwd();
const executionNum = Number(event.executionNum ?? 0);

// Check git status --porcelain
let dirty = false;
try {
  const status = execSync('git status --porcelain', {
    cwd: workspacePath,
    shell: true,
    encoding: 'utf8',
  });
  dirty = status.trim().length > 0;
} catch {
  dirty = true;
}

if (!dirty || executionNum >= 3) {
  console.log(JSON.stringify({ decision: 'stop' }));
  process.exit(0);
}

// Run checks: typecheck + test
let output = '';
let failed = false;
for (const cmd of ['npm run typecheck', 'npm test']) {
  try {
    const res = execSync(cmd, {
      cwd: workspacePath,
      shell: true,
      encoding: 'utf8',
      maxBuffer: 50 * 1024 * 1024,
    });
    output += `\n=== ${cmd} ===\n${res}`;
  } catch (err) {
    failed = true;
    const stdout = err.stdout ? err.stdout.toString() : '';
    const stderr = err.stderr ? err.stderr.toString() : '';
    output += `\n=== ${cmd} (exit ${err.status}) ===\n${stdout}${stderr}`;
  }
}

if (!failed) {
  console.log(JSON.stringify({ decision: 'stop' }));
  process.exit(0);
}

console.log(
  JSON.stringify({
    decision: 'continue',
    reason:
      'Checks are red. Fix the root cause. Never loosen or delete assertions.\n' +
      tail(output),
  })
);
process.exit(0);
