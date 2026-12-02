# Spawn and report

A project lead creates a task, starts a worker on it in a fresh worktree (or the repo, for an investigation), hears the worker's status line, and acks it; an investigation's findings then reach the orchestrator on their own.

## Sub-features

- `spawn-implement` creates the worktree and branch named after the task and starts the worker with its brief.
- `spawn-investigate` starts a read-only worker in the repo with a report file.
- `report-news` surfaces a worker's new status line to its lead.
- `ack-findings` passes an investigation's `done:` up as an `outcome:` line.

## How to get to it (user POV)

- `bin/fleet new <name>`, fill the brief, then `bin/fleet spawn <name> <template> <project>`.
- `bin/fleet wait`, or the lead's Stop hook, delivers the news.
- `bin/fleet ack <name>` marks it handled.

## Driving it with fleet-verify

- **Implement spawn.** Run `$V new build` then `$V spawn build implement`. Output reads `started <t> (implement) in .../sandbox/home/worktrees/repo/<t>`.
- **Worker report.** Run `$V fleet wait --timeout 60`. Output lists `<t>: new status:` and `done: stub built`. Run `$V fleet ack <t>`, so the next wait hears only the investigation.
- **Branch exists.** Run `git -C ~/.fleet-verify/runs/<id>/sandbox/repo log --oneline <t>`. It shows a `stub work` commit on the task's branch.
- **Investigate spawn.** Run `$V new ask` then `$V spawn ask investigate`. Output reads `started <t> (investigate) in .../sandbox/repo`.
- **Findings pass up.** Run `$V fleet wait --timeout 60`, then `$V fleet ack <t>` for the investigate task. `$V snap findings`; its `lead-status.txt` has `outcome: <t>: findings in .../reports/<t>.md: stub answer`.
- **Proof.** The snapshot's `<t>/hc-get.json` shows a live terminal with `"template": "investigate-fv<id>"`, and `<t>/brief.md` ends with a Fleet section naming the report file.

## Gotchas

- `spawn` refuses a brief with placeholder lines; `new` fills them for you.
- Spawned terminals show in a Herdr space named `fleet`, alongside real ones.
