# Implement to ship handover

When an implement worker reports its branch built, the lead hands the task to a fresh ship worker in the same worktree; the build itself never reaches the user, and the ship worker's PR does.

## Sub-features

- `built-silent` acking an implement worker's `done:` passes nothing up.
- `next-replace` `fleet next` removes the implement terminal and starts a ship worker under the same task name.
- `next-brief` the brief's Role line switches to ship and the task's news is acked.
- `ship-outcome` acking the ship worker's `done:` passes `outcome: ... PR ready:` up.

## How to get to it (user POV)

- After an implement worker's `done:`, the lead runs `bin/fleet next <name>`.

## Driving it with fleet-verify

- **Build.** Run `$V new handover`, `$V spawn handover implement`, `$V fleet wait --timeout 60`. Output shows `done: stub built`.
- **Snapshot before.** Run `$V snap built`. Its `<t>/meta` has `role=implement`; note the terminal `address` in `<t>/hc-get.json`.
- **Hand over.** Run `$V next handover`. Output reads `started <t> (ship) in .../worktrees/repo/<t>` (the same worktree).
- **Ship report.** Run `$V fleet wait --timeout 60`. Output shows only `done: https://example.invalid/pull/1 stub shipped`, not the earlier build line.
- **Pass up.** Run `$V fleet ack <t>`, then `$V snap shipped`.
- **Proof.** In the `shipped` snapshot: `lead-status.txt` contains exactly one `outcome: <t>:` line, `outcome: <t>: PR ready: https://example.invalid/pull/1 stub shipped`; `<t>/meta` has `role=ship` and `template=ship-fv<id>`; `<t>/brief.md`'s `- Role:` line names ship; `<t>/hc-get.json` has a different `address` from the `built` snapshot.

## Gotchas

- Plain `fleet next` defaults to the `ship` template, which a sandbox run does not install; `$V next` passes `ship-fv<id>` for you.
- `fleet next` refuses a worker that is `working` or `starting`; wait for its report first.
