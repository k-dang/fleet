# fleet verification map

The maintained source for verifying fleet's user-facing behavior. fleet's
user here is a project lead running `bin/fleet`; what the user ultimately
sees is the lead's status file, which the orchestrator relays. Read this
index, then use the matching feature file as the recipe.

SKILL.md covers launching a run, `doctor`, the commands, evidence, and
`down`; these conventions add to it.

## Baseline preconditions

- A run is up and `doctor` ends `doctor: ok`.
- Every command below is written without its `FV_RUN=<id>` prefix; add it.
- `<t>` is the full task name `new` printed (`fv<id>-<short>`).
- Never drive a task that this run did not create.

## Driving conventions

- Start each recipe with a fresh `new`; tasks do not share state.
- Assert on fleet's output and on the snapshot files, not on timing.
- Record which sub-feature IDs a run covered.

## Feature entry contract

Each feature file has an H1 title, one paragraph of user-visible behavior, and
four H2s in order: `Sub-features`, `How to get to it (user POV)`,
`Driving it with fleet-verify` (opening with `Preconditions:` when the recipe
needs more than the baseline), and `Gotchas`.

## Features

- [Spawn and report](./spawn-and-report.md): spawning workers, their status reaching the lead, and acks passing outcomes up.
- [Implement to ship handover](./stage-handover.md): `fleet next` replacing a built branch's worker with a fresh ship worker.
- [PR sent back](./pr-sent-back.md): a `review:` line sending a fresh ship worker of the same template back to the PR.
- [Blocked and failed](./blocked-and-failed.md): a worker's question answered in place, and a failure passed up as an ask.
- [Digest and clean](./digest-and-clean.md): where tasks stand, and clean refusing unlanded work.
- [Ask and answer](./ask-and-answer.md): a lead's ask with choices, answered with `fleet answer` or in Herdr's Fleet decisions panel.
