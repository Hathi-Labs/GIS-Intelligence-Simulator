# HANDOFF — what the last session left unfinished

**This file is a QUEUE OF ACTIONS, not a status board.** A session hook, or the
first lines of `AGENTS.md`, point every new session here so that nobody has to
remember what was in flight.

## The one rule that keeps it honest

> Never restate state here. Point at it, and carry the command that re-derives it.

Your task board (or work plan) holds the current state. A handoff that also
described state would be a second board. One of the two stops being updated
first, and the stale one gets trusted because it is the one loaded into the
prompt.

So every entry carries a **Check**: a command whose output tells you whether
the entry is still real. You do not trust this file. You run the Check.

## The protocol

**At the start of a session**, before the work you were asked to do:

1. Run the **Check** of every entry.
2. **Delete every entry whose Check shows it is done.** Do it in your first
   commit. Close its task on the board too.
3. Tell the user what is left, in one short list. Then go on.

**During a session**, the moment you create an obligation, add its entry. Do it
then, while you remember why. Do not wait for the end, when context is short.

**Before you end a session**, add an entry for anything you hand over: work you
started, an owner gate you hit, a finding you scoped out, a decision you are
owed. If you are not sure it matters, add it. One line costs nothing.

## Entry shape

```
### H-<n> · <one line, imperative> · [AGENT|OWNER]
- **Task:** <task id or URL. The task holds the full text.>
- **Check:** `<command>` → <what its output means STILL PENDING>
- **Added:** <YYYY-MM-DD> by <session or person>
```

- `[AGENT]`: any session can do it. `[OWNER]`: only a human can (a gate, a
  decision, a secret).
- The Check must be runnable and cheap. "Ask Sam" is not a Check. If you cannot
  write one, the entry is state, and it belongs on the board.
- **Ids are never reused.** Take the next number from the highest `H-n` in this
  file and in `git log -p -- HANDOFF.md`. Check `origin/main` again right
  before you merge, because two branches can pick the same number.

## Queue

<!-- Add entries below, newest last. Delete an entry when its Check passes. -->

### H-2 · Take Google models (#31) to an open pull request · [AGENT]
- **Task:** Hathi Labs #31 `mt-021f77b7`. Branch `feat/mt-021f77b7-google-models` at 15b142b7a. Worktree `../GIS-Intelligence-Simulator.worktrees/mt-021f77b7-google-models`: it has no `.env`, and its `node_modules` is a junction to this checkout.
- **Check:** `gh pr list --repo Hathi-Labs/GIS-Intelligence-Simulator --head feat/mt-021f77b7-google-models --state all --json number -q length` → `0` means still pending
- **Left (2026-12-03 session):** the branch is at e2727f761 (changelog fragment `2-gemini-default-provider.md` predicts PR #2). Done: track test (fails identically on main at line 1226, now task #32), the Brave check (voice, chat and HUD probe on Gemini; HUD labels gap is task #33), and diff-reviewer APPROVE (its 2 should-fix items fixed in e2727f761). Left: read the ws-verifier verdict on e2727f761, push, open the PR, post evidence on #31, move #31 to review. The worktree now holds a copy of `.env` (copied 2026-12-02 on the owner's chat word; plan-guard says chat permission is not a grant).
- **Known:** `src/voice/providerCommands.test.mjs:909` fails on Windows on the base commit too. It passes on Linux.
- **Added:** 2026-12-02 by the Claude session that built #31

### H-3 · Build the demo UI cut, starting with removing the first-launch Welcome card and the Radio layer · [AGENT]
- **Task:** none yet. Create it in Hathi Labs → "GIS Intelligence Simulator". It overlaps rebrand epic #4 (#11/#12/#13). Plan and inventory: `C:\Users\VIJAYR~1\AppData\Local\Temp\claude\f7a0963fd9b5f69f\c027eb71-44f6-42e2-8d4b-00c4a468690a\scratchpad\ui-cut-plan.md`. Copy it onto the task first.
- **Check:** `grep -c 'data-gev-view="welcome"' index.html` → `1` means still pending
- **Added:** 2026-12-02 by the Claude session that built #31

### H-4 · Add the Gemini settings to `.env.example` (#31 branch) and to `.env` · [OWNER]
- **Task:** Hathi Labs #31. Plan-guard blocks agents from writing `.env*` files.
- **Lines:** under `GEMINI_LIVE_MODEL` in `.env.example`, add `# VITE_AI_PROVIDER=gemini` and `# GEMINI_HUD_SUMMARY_MODEL=gemini-3.5-flash-lite`, each with a one-line comment. The meanings are in `docs/CURRENT-STATE.md` on the branch. In your own `.env`, add `VITE_AI_PROVIDER=gemini`.
- **Check:** `git grep -c VITE_AI_PROVIDER feat/mt-021f77b7-google-models -- .env.example` → no output means still pending
- **Added:** 2026-12-02 by the Claude session that built #31

### H-5 · Take rebrand slices #11 (brand, logo, splash) and #12 (welcome, no halfpixel or social links) to open PRs · [AGENT]
- **Task:** Hathi Labs #11 `mt-5119ab22` and #12 `mt-edf2297e`, both claimed overnight on the owner's chat direction ("GIS Intelligence Simulator", generated logo). Worktrees: `../wt-GIS-Intelligence-Simulator-mt-5119ab22-brand` (dev :4175) and `../wt-GIS-Intelligence-Simulator-mt-edf2297e-welcome` (dev :4176). Logo source: `scratchpad/logo/gis-logo.svg` of session eb880c01 (Gemini concept, redrawn as SVG).
- **Check:** `gh pr list --repo Hathi-Labs/GIS-Intelligence-Simulator --state all --search "mt-5119ab22 OR mt-edf2297e" --json number -q length` → less than `2` means still pending
- **Added:** 2026-12-03 by the overnight coordinator session

### H-6 · Build #13 (product-name strings and prompts), then a local preview merging #31, #11, #12 and #13 · [AGENT]
- **Task:** Hathi Labs #13 `mt-b0ea88df`. The preview is a local branch only (no PR), so the owner sees everything in one place in the morning.
- **Check:** `git branch --list 'preview/*'` → empty means still pending
- **Added:** 2026-12-03 by the overnight coordinator session
