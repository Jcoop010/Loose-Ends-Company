# Brief NNN: short title

**Status:** draft

## Goal

One or two sentences on what should be true when this brief is finished.

## Why

Why this matters now, in plain words.

## Context

Links, files, and facts the builder should use (repo paths, live URLs, related briefs, Drive docs).

- Repo: `Jcoop010/Loose-Ends-Company`
- Live site: https://www.looseendsos.app

## Files allowed to touch

List every path or path prefix the builder may change. Do not edit anything outside this list without calling it out in the PR and getting approval.

-

## Steps

1.
2.
3.

## Done checks

Testable checkboxes. A check is done only when the command or behavior was actually run or observed.

- [ ] `npm run typecheck` passes with 0 errors
- [ ] `npm test` passes
- [ ] `npm run build` passes
- [ ] Specific behavior:
- [ ] Screenshots (paths or PR attachments):

This repo has no separate lint script in `package.json`. Use `npm run typecheck` unless a later brief adds linting.

## Out of scope

What not to do. Include "do not push to `main`" and anything that needs explicit owner approval (Stripe, secrets, deploys, outbound messages).

- Do not push to `main` or merge this work unless the owner explicitly asks.
- Do not change Stripe prices, secrets, or send outbound messages.

## Notes for reviewer

What to look at first, known risks, and any questions left open.
