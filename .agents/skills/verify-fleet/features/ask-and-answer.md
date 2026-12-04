# Ask and answer

When a project lead needs the user to decide something, its question becomes an ask: a record with an ID and, optionally, choices to pick from. The user answers it in chat, where the orchestrator runs `fleet answer`, or in Herdr's Fleet decisions panel, which runs the same command. Either way the answer reaches the project lead's terminal, the ask closes, and an `answered:` line tells the orchestrator not to ask again.

## Sub-features

- `ask-record` `fleet report --ask --choice <a> --choice <b> "<question>"` prints the ask's ID, `<project>-<n>`, writes `asks/<n>.json` in the lead's task folder (question, choices, no answer), and appends `ask: <id>: <question> (choices: <a> | <b>)` to the lead's status.
- `ask-plain` an ask without `--choice` has a record with no choices and a status line without the choices suffix.
- `failed-ask-id` a failure passed up by `fleet ack` is an ask too: `ask: <id>: <t>: failed: <why>`, with a record.
- `answer-deliver` `fleet answer <id> <text>` sends the answer to `lead-<project>` with `hc send`, records it in the ask, and appends `answered: <id>: <text>` to the lead's status.
- `answer-once` answering an answered ask fails and changes nothing.
- `answer-undelivered` when the lead's terminal is gone, `fleet answer` fails and the ask stays open.
- `panel-list` the panel shows each open ask, oldest first, with its ID, question, and choices; answered asks are not shown.
- `panel-live` a new ask appears in the open panel without reopening it.
- `panel-answer` picking a choice and sending it in the panel does what `fleet answer` does, and the ask leaves the list.
- `panel-error` an answer that fails shows its error in the panel, and the ask stays listed.

## How to get to it (user POV)

- The orchestrator relays an ask in chat; the user replies there, and the orchestrator runs `bin/fleet answer <id> "<answer>"`.
- Or the user opens Fleet decisions from Herdr's command palette, picks a choice (or types an answer), and sends it.

## Driving it with fleet-verify

Preconditions: `up` started the run's stub lead terminal, `lead-fv<id>`, which prints each line it receives; `doctor` shows `lead terminal: live`. `$V widget` starts the Herdr app for the panel steps if it is not running, and `down` closes it again. `<a>` is an ask ID, `fv<id>-<n>`.

- **Ask with choices.** Run `$V fleet report --ask --choice Postgres --choice SQLite 'Which database should the cache use?'`. Output is `fv<id>-1`. In a `$V snap asked`, `lead-status.txt` ends with `ask: fv<id>-1: Which database should the cache use? (choices: Postgres | SQLite)`, and `asks/1.json` holds the question, both choices, and a null answer.
- **Plain ask.** Run `$V fleet report --ask 'Ship it behind a flag?'`. Output is `fv<id>-2`; its record has no choices and its status line no suffix.
- **Failure ask.** Run `$V new breaks`, `$V script breaks 'failed: cannot reach the API'`, `$V spawn breaks implement`, `$V fleet wait --timeout 60`, `$V fleet ack <t>`. `lead-status.txt` gains `ask: fv<id>-3: <t>: failed: cannot reach the API`, and `asks/3.json` exists.
- **Answer.** Run `$V answer fv<id>-1 SQLite`. In a `$V snap answered`: `lead-screen.txt` shows the stub lead received one line naming `fv<id>-1`, the question, and `SQLite`; `asks/1.json` has answer `SQLite` and an answered time; `lead-status.txt` ends with `answered: fv<id>-1: SQLite`.
- **Only once.** Run `$V answer fv<id>-1 Postgres`. It exits 1 saying the ask was already answered; a `$V snap answered-twice` matches `answered` in `asks/1.json` and `lead-status.txt`.
- **Open the panel.** Run `$V widget`. It passes `herdr-app check` and opens this checkout's panel in a new tab, reading the sandbox. `$V shot open` shows `fv<id>-2` and `fv<id>-3`, and not `fv<id>-1`.
- **Live.** Run `$V fleet report --ask --choice Today --choice 'Next week' 'When should it ship?'` (`fv<id>-4`), then `$V shot live`: the ask is listed last, with both choices.
- **Answer in the panel.** Run `$V press select-fv<id>-4`, `$V press choose-2`, `$V press send`. In a `$V snap panel-answered`, `asks/4.json` has answer `Next week`, `lead-screen.txt` shows it received, and `lead-status.txt` ends with `answered: fv<id>-4: Next week`. `$V shot panel-answered` no longer lists `fv<id>-4`.
- **Lead gone.** Run `$V fleet report --ask --choice Yes --choice No 'Keep the old endpoint?'` (`fv<id>-5`), then `$V lead-stop`. Run `$V answer fv<id>-2 Yes`: it exits 1 naming `lead-fv<id>`. Run `$V press select-fv<id>-5`, `$V press choose-1`, `$V press send`, then `$V shot panel-error`: the panel shows that error, and `fv<id>-5` is still listed. A `$V snap undelivered` has null answers in `asks/2.json` and `asks/5.json`, and no new `answered:` line.

## Gotchas

- `$V answer` runs `bin/fleet` with no session, as the orchestrator and the panel do. `$V fleet answer` would run it as the lead.
- `$V widget` installs this checkout's mod as `fleet-decisions-fv<id>`, so `press` reaches that copy and the user's own panel is untouched; `down` removes the copy and closes its tab.
- The panel redraws on a folder watch, so a `shot` taken the instant a command returns can show the old list. Shoot again rather than editing a record.
- `press` drives the panel through its named commands; typed answers cannot be sent from the shell. Typed and chosen answers send through the same `fleet answer` call, so check typing by hand in the app when the input changes.
- Not covered: a real orchestrator relaying asks and handling `answered:` lines, and a real lead acting on an answer.
