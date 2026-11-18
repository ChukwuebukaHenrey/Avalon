# Avalon: working rules for Claude

## Start of every session

1. Read `HANDOFF.md` first. It holds the goal, decisions, what has been confirmed, what is left to confirm, and the exact next action. Do not redo work it lists as done.
2. Then read only what the next action needs. The research brief is `assests/Codegeist 2026 — Idea Research & Recommendation.md`; its section I overrides earlier sections. Control rules are in `engine/CONTROLS.md`; spike evidence is in `spike/logs/SPIKE-RESULTS.md`.

## Context limit: stop and hand off at about 150k tokens

When context use reaches about **150,000 tokens** (estimate if the exact figure isn't shown):

1. Finish the current step only at a safe point: files saved, nothing half-edited, no deploy mid-flight.
2. Update `HANDOFF.md` so that a model with no conversation history can continue. It must contain:
   - the goal, requirements and constraints;
   - final decisions and their reasons;
   - completed work, changed files and verification results;
   - current state, unfinished work, blockers and failed approaches;
   - essential paths, commands, references and dependencies;
   - an ordered checklist of remaining work and the exact next action.
3. Tell Ebuka it's time to clear context (`/clear`), then stop. Don't start new work.

## Cost and style

- Use the smallest, cheapest model that can do each task reliably. Reserve stronger models for architecture, hard debugging, or tasks where smaller models fail.
- Keep prompts and replies concise. Avoid unnecessary delegation and repeated work.

## Project rules

- Never commit `.env` (it holds `ATLASSIAN_API_TOKEN`). Ask before committing or pushing. The git identity is repo-local, using the GitHub no-reply address.
- Teamwork Graph reads only work as the user from **UI resolvers**. They fail inside Rovo actions (see HANDOFF §5 #6). Actions and MCP tools read stored results.
- `evaluate()` stays pure and deterministic, with no LLM. To change a rule: edit `engine/CONTROLS.md`, relabel the fixtures in `engine/fixtures/cases.mjs`, then change the code. Run `cd engine && npm test`.
- Forge CLI on this machine is slow and flaky. Pass `< /dev/null`, `--non-interactive` and long timeouts, and retry on ETIMEDOUT. Scope changes need `forge deploy --approve MAJOR_VERSION_RULE`, then `forge install --upgrade --confirm-scopes`.
- No Forge LLM, no external egress, synthetic data only. Don't show or name third-party products or logos in demo material.
