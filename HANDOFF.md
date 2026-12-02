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

### H-3 · Finish the demo UI cut: slices A (#37, no Welcome card) and B (#38, no Radio layer) to open PRs · [AGENT]
- **Task:** Hathi Labs #34 `mt-e8811e35`, which holds the inventory. Slices C+D are PR 5 (#35, verified).
  - #37 `mt-f2e0aa39`: in build in `../wt-GIS-Intelligence-Simulator-mt-f2e0aa39-welcome-off` (dev :4181).
  - #38 `mt-f02f9a3d`: in build in `../wt-GIS-Intelligence-Simulator-mt-f02f9a3d-radio-off` (dev :4182).
  - Stories stays (owner, 2026-12-03).
- **Check:** `gh pr list --repo Hathi-Labs/GIS-Intelligence-Simulator --state all --search "mt-f2e0aa39 OR mt-f02f9a3d" --json number -q length` → less than `2` means still pending
- **Added:** 2026-12-02 by the Claude session that built #31

### H-4 · Add the Gemini settings to `.env.example` (#31 branch) and to `.env` · [OWNER]
- **Task:** Hathi Labs #31. Plan-guard blocks agents from writing `.env*` files.
- **Lines:** under `GEMINI_LIVE_MODEL` in `.env.example`, add `# VITE_AI_PROVIDER=gemini` and `# GEMINI_HUD_SUMMARY_MODEL=gemini-3.5-flash-lite`, each with a one-line comment. The meanings are in `docs/CURRENT-STATE.md` on the branch. In your own `.env`, add `VITE_AI_PROVIDER=gemini`.
- **Check:** `git grep -c VITE_AI_PROVIDER feat/mt-021f77b7-google-models -- .env.example` → no output means still pending
- **Added:** 2026-12-02 by the Claude session that built #31

### H-8 · Merge the verified PRs (2 Gemini, 3 brand, 4 welcome, 5 plain first load) · [OWNER]
- **Task:** Hathi Labs #31, #11, #12, #35.
  - Merge order: PR 5 and #13's PR both re-pin the voice tool-contract hashes in `src/firstRunExperience.test.mjs` and `src/voice/actionSchemas.test.mjs`. Whichever merges second keeps both changes and recomputes the hash.
  - The owner approved the PR #2 merge in chat, but plan-guard blocks agent merges without a grant.
- **Action:** merge by hand (squash), or hand-write `ALLOW-UNTIL <date> merge — reason` into `.claude/OWNER_GRANTS.md`. PR #2's evidence is on #31: its unit failures match main, apart from one flaky test.
- **Check:** `gh pr list --repo Hathi-Labs/GIS-Intelligence-Simulator --state open --json number -q 'map(.number)'` → still lists 2, 3, 4 or 5 means pending
- **Added:** 2026-12-03 by the overnight coordinator session

### H-5 · Take rebrand slices #11 (brand, logo, splash) and #12 (welcome, no halfpixel or social links) to open PRs · [AGENT]
- **Task:** Hathi Labs #11 `mt-5119ab22` and #12 `mt-edf2297e`, both claimed overnight on the owner's chat direction ("GIS Intelligence Simulator", generated logo). Worktrees: `../wt-GIS-Intelligence-Simulator-mt-5119ab22-brand` (dev :4175) and `../wt-GIS-Intelligence-Simulator-mt-edf2297e-welcome` (dev :4176). Logo source: `scratchpad/logo/gis-logo.svg` of session eb880c01 (Gemini concept, redrawn as SVG).
- **Check:** `gh pr list --repo Hathi-Labs/GIS-Intelligence-Simulator --state all --search "mt-5119ab22 OR mt-edf2297e" --json number -q length` → less than `2` means still pending
- **Added:** 2026-12-03 by the overnight coordinator session

### H-6 · Build #13 (product-name strings and prompts), then a local preview merging #31, #11, #12 and #13 · [AGENT]
- **Task:** Hathi Labs #13 `mt-b0ea88df`. The preview is a local branch only (no PR), so the owner sees everything in one place in the morning.
- **Check:** `git branch --list 'preview/*'` → empty means still pending
- **Added:** 2026-12-03 by the overnight coordinator session
- **Progress (2026-12-03 02:10 IST):**
  - The preview branch `preview/overnight-2026-12-03` lives in the #31 worktree (`../GIS-Intelligence-Simulator.worktrees/mt-021f77b7-google-models`) and is served on :4180. It merges #31, #11, #12, #13 (before its repair) and #35.
  - #13 is in a repair round on `mt-b0ea88df-strings`, whose fragment is renumbered to 6. After re-verify, it gets pushed, gets a PR, and is re-merged into the preview.
  - Then merge #37 and #38 into the preview.

### H-7 · War-game demo mode (epic #36): PAUSED, the owner decides the next step · [OWNER]
- **Status 2026-12-03:** the planning sub-agent was stopped by the model provider's safeguards (usage-policy flag `general_harms`). No plan or code exists. Do not resume this epic without the owner's direction.
- **Task:** Hathi Labs #36 `mt-13cf72ee` (an Epic with its contract). The owner asked 2026-12-03:
  - simulated tanks, aircraft, drones, loitering munitions, infantry and regiments over 3D terrain at the India–Pakistan border;
  - playback;
  - drone and tank camera feeds;
  - a one-click demo mode;
  - icons like the aircraft and satellite icons;
  - everything labelled simulated.
- **Facts:** keyless terrain renders over Poonch (screenshot `scratchpad/terrain-4175.png` of session eb880c01). A Plan agent's placement and slice plan is due. Scenario names are an open owner decision ("Sindhu" read as Sindoor); the data is notional only.
- **Check:** `gh pr list --repo Hathi-Labs/GIS-Intelligence-Simulator --state all --search "mt-13cf72ee" --json number -q length` → `0` means still pending
- **Added:** 2026-12-03 by the overnight coordinator session
