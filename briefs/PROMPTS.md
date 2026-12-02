# Copy-paste prompts

Replace `NNN` and `slug` before you paste. Do not change the meaning of the instructions.

## (a) Antigravity — implement a brief

```
Read briefs/NNN-*.md and AGENTS.md if present. Implement only what the brief says, on branch brief/NNN-slug. Run the done checks, then open a PR titled [NNN] ... and update the brief Status to in review.
```

Longer version, if you want more guardrails:

```
You are implementing a Loose Ends OS brief in the Jcoop010/Loose-Ends-Company repo.

1. Read briefs/NNN-*.md and AGENTS.md if present.
2. Implement only what the brief says. Do not expand scope. Do not edit files outside the brief's "Files allowed to touch" list unless you call that out and stop for approval.
3. Work on a new branch named brief/NNN-slug, created from main. Never push to main. Never merge.
4. Run every Done check in the brief (typecheck, tests, build, the specific behavior, and screenshots if asked).
5. Open a pull request into main titled "[NNN] <short description>", with the body linking to briefs/NNN-*.md and listing done-check results.
6. Update the brief Status line to: in review.

Product name is Loose Ends OS. Keep money math in integer cents. Do not change Stripe, secrets, or send messages unless the brief and the owner explicitly allow it.
```

## (b) Gemini Pro — review a plan or PR

Paste this first, then paste the brief and the plan or the PR diff.

```
You are a critical reviewer for a Loose Ends OS change (product: Loose Ends OS at looseendsos.app; $199/mo unlimited seats; $249 pilot with the guarantee "Find $500+ in hidden leaks in 48 hours—or pay $0").

Do not implement the change. Review only.

Please:
1. List risks (incorrect pricing, legal/guarantee wording, billing side effects, broken tests, scope creep, anything that could ship a wrong dollar amount).
2. List missed edge cases (other pages or files that still show the old copy, mobile layout, tests that still expect old values, docs vs UI mismatch).
3. Score the work pass or fail against every Done check in the brief. For each check, say pass, fail, or cannot tell — and why.
4. Call out anything that is out of scope or needs the owner's approval before merge.

Be direct. If you cannot tell from the diff, say so. End with a single verdict: PASS, FAIL, or NEEDS MORE EVIDENCE.
```

Save Gemini's answer to `briefs/reviews/NNN-gemini.md` or to the Google Drive Reviews folder: https://drive.google.com/drive/folders/1LYohInri3B6x8MZQ0LaBOBGJz1VkQ7MN
