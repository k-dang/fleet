# Blocked and failed

A worker that asks a question reports `blocked:` and the lead answers it in place; a worker that cannot finish reports `failed:`, and acking it passes the failure to the orchestrator as an `ask:` the user must decide.

## Sub-features

- `blocked-answer` a `blocked:` line, answered with `hc send`, leads to a new report from the same terminal.
- `blocked-silent` acking a `blocked:` line passes nothing up.
- `failed-ask` acking a `failed:` line passes `ask: <t>: failed: <why>` up.

## How to get to it (user POV)

- The lead sees `blocked:` or `failed:` news, answers with `hc send <name> "<answer>"`, or acks to pass a failure up.

## Driving it with fleet-verify

- **Ask.** Run `$V new asks`, `$V script asks 'blocked: which file?'`, `$V spawn asks implement`, `$V fleet wait --timeout 60`. Output shows `blocked: which file?`.
- **Silent ack.** Run `$V fleet ack <t>`. `lead-status.txt` in a `$V snap asked` gains no line.
- **Answer.** Run `$V say asks 'use stub-work.txt'`, then `$V fleet wait --timeout 60`. Output shows `done: stub built` from the same terminal address. Run `$V fleet ack <t>`, so the next wait hears only the failure.
- **Fail.** Run `$V new breaks`, `$V script breaks 'failed: cannot reach the API'`, `$V spawn breaks implement`, `$V fleet wait --timeout 60`, `$V fleet ack <t>`.
- **Proof.** `$V snap failed`; `lead-status.txt` contains `ask: <t>: failed: cannot reach the API`.

## Gotchas

- `script` must run before the step that makes the stub report; it applies to the next report only.
- `say` reaches the stub only while its terminal is live; a removed or exited terminal needs `fleet relaunch`.
