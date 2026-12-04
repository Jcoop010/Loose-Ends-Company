# team/lessons.md — Loose Ends OS Lessons Learned

## Solo-founder operating principles
- **Quota protection:** Lead on High (not Medium/xhigh), workers on Hydrogen; stable prompt prefix (`AGENTS.md` → `team/lessons.md` → task) for 95% prompt-cache savings; disk memory via `HANDOFF.md`.
- **Audit-first:** Days 2–5 audit existing live code; do not rebuild working features; log concrete gaps for owner approval only.
- **3-tier Undo Gates:** One-Click Undo (auto on green) → Cleanup Undo (green + `@verifier` ACCEPT) → No Undo (owner sign-off only: migrations, `loose-ends-mcp`, Stripe/billing, `.env*`, pushes to `main`, deploys, outbound client emails, `agent_action_ledger` mutations).
- **Integer-cent money:** All money calculations use `BIGINT` / integer cents.
- **Human-in-the-loop:** prepare reviewable draft (`draft_id` + exact action + target) → validate → pause & store checkpoint → execute ONCE only when approval matches exact `draft_id`/action; reject stale or duplicate approvals.
- **Zero-migration hardening:** ledger approvals require `.eq('status','pending_approval')` CAS guard; shadow/migration loops enforce fail-closed `MAX_ROWS`/`MAX_FILES`/deadline budgets and halt on malformed non-empty money/date cells instead of coercing to `0`/`null`.
