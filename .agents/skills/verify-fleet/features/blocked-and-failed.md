# Blocked and failed

A worker that asks a question reports `blocked:` and the lead answers it in place; a worker that cannot finish reports `failed:`, and acking it passes the failure to the orchestrator as an `ask:` the user must decide; a worker waiting on a permission prompt passes up a `prompt:` line for the user to approve in its tab.

## Sub-features

- `blocked-answer` a `blocked:` line, answered with `hc send`, leads to a new report from the same terminal.
- `blocked-silent` acking a `blocked:` line passes nothing up.
- `failed-ask` acking a `failed:` line passes `ask: fv<id>-<n>: <t>: failed: <why>` up, as an ask with a record (see [Ask and answer](./ask-and-answer.md)).
- `prompt-up` acking a worker stuck on a permission prompt passes `prompt: <t>: worker is waiting on a permission prompt` up, with no ask record, even when its last line was a `done:` already passed up.
- `prompt-again` a later prompt from the same worker passes up again; acking the same wait twice does not.

## How to get to it (user POV)

- The lead sees `blocked:` or `failed:` news, answers with `hc send <name> "<answer>"`, or acks to pass a failure up.
- The lead sees `agent blocked` news for a worker on a permission prompt and acks it; the user approves it in the worker's tab.

## Driving it with fleet-verify

- **Ask.** Run `$V new asks`, `$V script asks 'blocked: which file?'`, `$V spawn asks implement`, `$V fleet wait --timeout 60`. Output shows `blocked: which file?`.
- **Silent ack.** Run `$V fleet ack <t>`. `lead-status.txt` in a `$V snap asked` gains no line.
- **Answer.** Run `$V say asks 'use stub-work.txt'`, then `$V fleet wait --timeout 60`. Output shows `done: stub built` from the same terminal address. Run `$V fleet ack <t>`, so the next wait hears only the failure.
- **Fail.** Run `$V new breaks`, `$V script breaks 'failed: cannot reach the API'`, `$V spawn breaks implement`, `$V fleet wait --timeout 60`, `$V fleet ack <t>`.
- **Proof.** `$V snap failed`; `lead-status.txt` contains `ask: fv<id>-1: <t>: failed: cannot reach the API`.
- **Prompt after done.** Run `$V new shipit`, `$V spawn shipit ship`, `$V fleet wait --timeout 60`, `$V fleet ack <t>` (passes `outcome: <t>: PR ready: ...`). Then `$V script shipit prompt`, `$V say shipit 'address the review'`, `$V fleet wait --timeout 60` (shows `<t>: agent blocked`), `$V fleet ack <t>`. `lead-status.txt` ends with `prompt: <t>: worker is waiting on a permission prompt`. Acking again adds nothing.
- **Prompt again.** Run `$V script shipit prompt`, `$V approve shipit yes`, `$V fleet wait --timeout 60`, `$V fleet ack <t>`: a second `prompt:` line. Then `$V approve shipit yes`, `$V fleet wait --timeout 60` (shows the same `done:` line), `$V fleet ack <t>`: no new line, since that outcome already passed up.
- **Proof.** `$V snap prompts`; `lead-status.txt` has one `outcome:` and two `prompt:` lines for `<t>`, and the lead's `asks/` has no record for them.

## Gotchas

- `script` must run before the step that makes the stub report; it applies to the next report only. `script <t> prompt` makes the stub wait blocked, as on a permission prompt, instead of reporting.
- `say` reaches the stub only while its terminal is live; a removed or exited terminal needs `fleet relaunch`. hc refuses to type into a blocked terminal, so a waiting prompt is approved with `approve`, which stands in for the user in the worker's tab.
