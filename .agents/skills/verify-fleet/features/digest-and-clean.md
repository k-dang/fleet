# Digest and clean

`fleet digest` tells the user where every task stands in four sections, and `fleet clean` removes a finished task while refusing to throw away work that has not landed.

## Sub-features

- `digest-sections` prints `Needs you`, `Underway`, `Finished`, and `Recently landed`, each present even when empty.
- `digest-built` an acked implement `done:` shows as `built, not yet handed to ship`.
- `clean-refuses` clean refuses a task with commits outside a merged PR.
- `clean-discard` `clean --discard` removes the terminal, worktree, branch, and task record.
- `clean-report` cleaning an investigation keeps its report.

## How to get to it (user POV)

- `/digest` runs `bin/fleet digest`.
- The lead runs `bin/fleet clean <name>`, with `--discard` only when the user says to throw the work away.

## Driving it with fleet-verify

- **Built task.** Run `$V new parked`, `$V spawn parked implement`, `$V fleet wait --timeout 60`, `$V fleet ack <t>`.
- **Digest.** Run `$V fleet digest`. `Underway` lists `fv<id>/<t>: built, not yet handed to ship`; all four headings print.
- **Refusal.** Run `$V fleet clean <t>`. Exit `1` and `fleet: <t> has unmerged work; not cleaning (--discard drops it)`.
- **Discard.** Run `$V fleet clean <t> --discard`. Output `cleaned <t>`; `hc get <t>` fails and `git -C ~/.fleet-verify/runs/<id>/sandbox/repo branch --list <t>` prints nothing.
- **Report kept.** Clean an acked investigation with `$V fleet clean <t>`. Output ends `report kept at .../reports/<t>.md` and that file exists.
- **Proof.** The transcript holds each command's output and exit code; `$V snap after-clean` shows no row for the cleaned tasks.

## Gotchas

- With no GitHub remote, every implement or ship task counts as unmerged; the merged-PR path of clean cannot be proven here.
- Digest calls `gh` for each task with a branch; expect `PR missing` for ship tasks in the sandbox.
