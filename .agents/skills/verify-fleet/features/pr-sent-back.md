# PR sent back

When a delivered PR gets review comments, failing checks, or a conflict, fleet's PR watch writes a `review:` line; the lead runs `fleet next` and a fresh worker of the task's own ship template goes back to the PR.

## Sub-features

- `review-news` a `review:` line reaches the lead as news.
- `review-same-template` `fleet next` with no template keeps the task's ship template.
- `review-redone` the new worker's `done:` is passed up again on ack.

## How to get to it (user POV)

- The project lead's watch polls each delivered PR (`FLEET_PR_POLL`) and writes `review: <PR URL> <what>`.
- The lead runs `bin/fleet next <name>`.

## Driving it with fleet-verify

Preconditions:

- A task has finished the handover recipe and its ship `done:` is acked.

- **Stand in for the PR watch.** Append the line the watch would write: `echo "review: https://example.invalid/pull/1 2 new review comments" >> ~/.fleet-verify/runs/<id>/sandbox/home/tasks/<t>/status`. State in the proof that this line was written by hand.
- **News.** Run `$V fleet wait --timeout 0`. Output shows the `review:` line.
- **Send back.** Run `$V fleet next <t>`, with no template, as a lead does. Output reads `started <t> (ship)`.
- **Redone.** Run `$V fleet wait --timeout 60`, `$V fleet ack <t>`, then `$V snap sent-back`.
- **Proof.** `<t>/meta` still has `template=ship-fv<id>`; `lead-status.txt` has a second `outcome: <t>: PR ready:` line only if its text differs from the first (fleet passes each distinct outcome once).

## Gotchas

- The real PR watch needs a GitHub remote and runs inside a lead's Stop hook; this recipe cannot prove the watch itself.
- The stub reports the same `done:` text both times, so fleet's once-per-outcome rule passes nothing new up; use `$V script <short> 'done: https://example.invalid/pull/1 addressed review'` before `next` to see a second outcome.
