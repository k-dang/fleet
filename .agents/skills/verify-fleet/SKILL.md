---
name: verify-fleet
description: Drive this checkout's bin/fleet against the real hc (Herdr Core) with stub workers in a disposable sandbox, and capture evidence. Use to prove a change to bin/fleet, the worker templates' wiring, or the lead's task lifecycle (spawn, report, ack, next, clean, digest) before filing it.
---

# Verify fleet

fleet's user is a project lead driving `bin/fleet`; its workers are hc
terminals. `fleet-verify` (in this folder) plays the lead against the real
hc server, with a stub worker in place of each agent, so a run proves fleet's
mechanics without spending model turns. The stub reports status to hc the way
Claude Code and pi do (OSC 7501), so hc delivers its first message, and it
appends the status line its role would (see `stub-worker`'s header).

What this cannot prove: a real agent following a template's prose, and
anything that needs GitHub (the PR watch, `fleet clean` after a merge). Say
so in the proof rather than claiming them.

Run every command from the checkout under test; the script drives the
`bin/fleet` beside it, not the installed one.

```bash
V=.agents/skills/verify-fleet/fleet-verify
```

## Launch

```bash
$V up
```

Prints `run <id> ready; evidence goes to <dir>`. It creates, under
`~/.fleet-verify/runs/<id>/` (`FLEET_VERIFY_HOME` overrides the root):

- `sandbox/`: a git repo with no remote, and a `FLEET_HOME` with project
  `fv<id>` registered and its lead's task record. This script is that lead;
  no lead agent runs. A stub lead terminal, `lead-fv<id>`, stands in for the
  lead's terminal: it prints each line typed into it, such as the answers
  `fleet answer` delivers.
- `evidence/`: the transcript and snapshots. Survives `down`.

It also writes three hc templates, `implement-fv<id>`, `ship-fv<id>`, and
`investigate-fv<id>`, into hc's templates folder. Every later command needs
the run id: prefix it with `FV_RUN=<id>` (shell state does not persist
between tool calls).

## Doctor

```bash
FV_RUN=<id> $V doctor
```

Read-only. Requires: the `bin/fleet` path is this checkout's, `hc server:
up`, all three templates `registered`, the sandbox present, `lead scope:
this session leads project fv<id>`, and `lead terminal: live`, then prints
`fleet ls`.
Ends `doctor: ok`, or `doctor: NOT ok` with exit 1. Run it first whenever a
step misbehaves.

## Drive

Task names take a short name; the script prefixes `fv<id>-`, which keeps them
apart from real fleet terminals on the same hc server. `new` prints the full
name, which `fleet` passthrough commands need.

| Command | Does |
|---|---|
| `new <short>` | `fleet new` with every placeholder filled; prints the full task name |
| `spawn <short> <implement\|ship\|investigate>` | `fleet spawn` on the run's stub template for that role |
| `next <short>` | `fleet next` onto the run's `ship-fv<id>` (plain `fleet next` defaults to `ship`, which a run does not install) |
| `script <short> '<line>'` | the stub's next report is `<line>` instead of its role's default, once |
| `say <short> '<text>'` | `hc send`, as a lead answers a worker; the stub then reports again |
| `approve <short> '<text>'` | `hc send --force`, standing in for the user approving a permission prompt in the worker's tab (`script <short> prompt` makes the stub wait on one) |
| `fleet <args...>` | any `bin/fleet` command as the lead (`wait --timeout 60`, `ack <full name>`, `ls`, `digest`, `clean <full name>`, `report --ask`) |
| `answer <id> '<answer>'` | `fleet answer` with no session, as the orchestrator and the decisions panel run it |
| `lead-stop` | removes the stub lead terminal, so answers cannot be delivered |
| `widget` | installs this checkout's decisions panel as the mod `fleet-decisions-fv<id>` and opens it in a new Herdr tab, reading the sandbox; starts the Herdr app if it is not running |
| `press <command>` | sends the panel one of its named commands: `select-<id>`, `choose-<n>` (1-based), `send` |
| `shot <label>` | `herdr-app shot` of the window, saved as `evidence/shot-<label>.png` |
| `snap <label>` | a numbered evidence snapshot; prints its folder |

`spawn`, `next`, `fleet`, and `answer` are logged to `evidence/transcript.txt`
with their output and exit code; `say`, `approve`, `press`, and `lead-stop` are logged
without it. After each step that starts or messages a
worker, run `fleet wait --timeout 60` before acking: the stub takes about a
second to report.

The feature recipes are in [`features/`](features/README.md).

## Evidence

A proof is the transcript plus a `snap` taken after each state change worth
showing. Each snapshot folder holds `fleet-ls.txt`, `fleet-digest.txt`,
`lead-status.txt` (what the orchestrator would hear), the lead's `asks/`
records, `lead-screen.txt` (what reached the stub lead), and per task its
`meta`, `status`, `brief.md`, `hc-get.json` (the real terminal's address,
state, status, template), and `screen.txt`.

Standards:

- Drive fleet the way a lead does: through `bin/fleet` and `hc send`. Never
  edit a task's `meta` or `status` by hand, except a `review:` line standing
  in for the PR watch, which needs GitHub (say so).
- Prove both sides of a state change: the command's output, and the record it
  changed (meta, brief, lead status, terminal address).
- Check what reaches the orchestrator in `lead-status.txt`, and what must not.
- Name what the run could not cover (real agents, GitHub).

## Cleanup

```bash
FV_RUN=<id> $V down
```

Discards each of the run's tasks with `fleet clean --discard` (its terminal,
worktree, and branch), removes the stub lead terminal, closes the panel's
tab and removes its mod copy, closes the Herdr app if `widget` started it,
deletes only the templates `up` wrote, and
removes the sandbox. Keeps `evidence/` and prints its path. Fails if any
`fv<id>-` terminal or the stub lead remains.
Run it after every run, failed ones included.

## Helpers

- `fleet-verify`: the driver above. `$V` with no command prints the command list.
- `stub-worker`: the stand-in agent hc runs from the stub templates. Not run by hand.
