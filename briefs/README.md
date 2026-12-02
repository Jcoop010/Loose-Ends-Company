# AI team briefs

This folder is how Grok Bot, Antigravity, and Gemini Pro work on Loose Ends OS together. There is no direct connection between those tools, so we share work through this GitHub repo (`Jcoop010/Loose-Ends-Company`) and a Google Drive folder.

**Product name:** Loose Ends OS (looseendsos.app). Use that name only.

**Shared Drive:** [Loose Ends OS – AI Team](https://drive.google.com/drive/folders/1JfzuYdn7dLw6Ef3H-U0GwKIBzVVStlRp) (folder id `1JfzuYdn7dLw6Ef3H-U0GwKIBzVVStlRp`)

| Subfolder | Link | Id |
| --- | --- | --- |
| Plans | [Open Plans](https://drive.google.com/drive/folders/1DpRYMND9QX9VpTzmKg3gMOKoggxLT13a) | `1DpRYMND9QX9VpTzmKg3gMOKoggxLT13a` |
| Reviews | [Open Reviews](https://drive.google.com/drive/folders/1LYohInri3B6x8MZQ0LaBOBGJz1VkQ7MN) | `1LYohInri3B6x8MZQ0LaBOBGJz1VkQ7MN` |
| Research | [Open Research](https://drive.google.com/drive/folders/1twHZdawK1CflCC8x9eXMU8bADlRA1Lfq) | `1twHZdawK1CflCC8x9eXMU8bADlRA1Lfq` |

## Roles

- **Grok Bot (coordinator).** Plans the work, writes briefs in this folder, reviews pull requests, runs checks, deploys on Vercel when the owner asks, and handles calls, shopping, and message drafts. Grok Bot does not push to `main`.
- **Antigravity (builder).** Works on Justin's computer in this repo. It reads a brief, implements only what that brief says, on a branch named `brief/NNN-slug`, then opens a pull request that references the brief. It never pushes to `main`.
- **Gemini Pro (second opinion).** Used in the Gemini app. Paste a plan, a brief, or a pull request diff into Gemini with the review prompt in `briefs/PROMPTS.md`. Save Gemini's answer to `briefs/reviews/NNN-gemini.md` (on the brief branch or a follow-up commit) or to the Drive **Reviews** folder.

Also read `AGENTS.md` at the repo root before writing any code.

## Lifecycle

Each brief has a **Status** line at the top. Move it through these states in order:

1. `draft` — brief is being written or still needs the owner's go-ahead
2. `ready` — brief is approved to implement
3. `in progress` — Antigravity (or another builder) has started the branch
4. `in review` — implementation PR is open; done checks should already have been run
5. `done` — PR is merged (by the owner, or after the owner says to merge) and checks passed

Do not skip from `draft` to `in progress` without the owner (or Grok Bot, after the owner says go) moving the status to `ready`.

## Numbering and file names

- Briefs are numbered `NNN` with three digits: `001`, `002`, `003`, and so on.
- File name: `briefs/NNN-short-slug.md` (example: `briefs/001-example.md`).
- Implementation branch: `brief/NNN-slug` (example: `brief/001-pricing-and-guarantee`).
- Gemini review write-up: `briefs/reviews/NNN-gemini.md`.
- To pick the next number, look at the highest `briefs/NNN-*.md` file already in the folder and add one. Do not reuse a number.

Start a new brief from `briefs/TEMPLATE.md`. Copy-paste prompts for Antigravity and Gemini are in `briefs/PROMPTS.md`.

## Workflow in plain words

1. Grok Bot writes a brief from the template, sets Status to `draft`, and shares it. The owner (or Grok Bot after the owner approves) sets Status to `ready`.
2. Antigravity reads `briefs/NNN-*.md` and `AGENTS.md`, creates branch `brief/NNN-slug` from the default branch (`main`), implements only the brief, and runs the done checks.
3. Antigravity opens a PR titled `[NNN] …` that links the brief, and updates the brief Status to `in review`.
4. Paste the plan or PR diff into Gemini Pro with the review prompt. Save the answer under `briefs/reviews/` or in Drive **Reviews**.
5. Grok Bot reviews the PR against the done checks. The owner merges when it is good. Then set Status to `done`.

**Never push to `main`.** Never merge unless the owner explicitly asks to merge.
