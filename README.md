# fleet

One agent you talk to, running a fleet of agents across your projects. You
give the **orchestrator** a request; it hands it to the **project lead** for that
project, which splits the work into tasks, writes each a brief, hands it to a
**worker**, checks the evidence that comes back, and passes up plain
outcomes. Workers make every change.

Workers take one of three roles:

- **implement**: builds the change in its own git worktree, checks that it
  works, and pushes the branch.
- **ship**: a fresh agent in that worktree that never saw the build. It
  reviews and proves the change against the user's words and files the pull
  request, and comes back when the PR needs work. The project lead starts it
  with `bin/fleet next` once the build checks out. A one-pass `ship-*`
  template, such as `ship-quick`, builds and ships a small change by itself.
- **investigate**: read-only; answers one question in a report file.
  `investigate-quick` runs the same role on Sonnet for narrow lookups.

Splitting implement from ship keeps each agent's context to one job and has
someone other than the builder prove the work.

fleet currently runs its agents in [hc](https://herdr.dev) (Herdr Core)
terminals, with Claude Code as the harness for the orchestrator and project
leads; a worker runs whichever harness its template names.

## Layout

- `.agents/skills/orchestrate/`: the protocol for the orchestrator and project leads. `/orchestrate` makes a
  session the orchestrator; fleet starts each project lead with
  `/orchestrate <project>`. `.claude/skills/orchestrate` is a symlink to it so
  Claude Code finds it too. It is project-local, so every session runs in this
  repo. On Windows, clone with Developer Mode on and `core.symlinks=true` so
  the symlink checks out as a link.
- `.agents/skills/digest/`: `/digest`, a catch-up on every task by project
  (`bin/fleet digest`). Linked into `.claude/skills/` the same way.
- `.agents/skills/verify-fleet/`: proves a change to fleet against the real
  hc. `fleet-verify` plays a project lead in a disposable sandbox with stub
  workers in place of agents, and keeps the evidence; `features/` holds a
  recipe per lifecycle feature. Linked into `.claude/skills/` the same way.
- `herdr-core/templates/`: the workers as hc templates. Each name starts with
  its role (`implement`, `ship`, `ship-quick`, `investigate`, `investigate-quick`); its `command:` line picks the harness
  and model, and its description tells a project lead when to use it. To change
  a worker's model everywhere, edit its `command:` line; to add a kind of
  worker, add a template; then rerun the install. To use other models on one
  machine, see Install. `ship-quick` needs `pi` on `PATH`.
- `herdr-core/brief.md`: the skeleton `fleet new` copies into each task's
  brief. Keep each placeholder a whole `<...>` line, since `fleet spawn`
  refuses a brief that still has one. The templates and the orchestrate skill
  name its sections, so renaming one means editing them too.
- `bin/fleet`: fleet's mechanics (project registry, task records,
  worktrees, agent launch, waiting, cleanup). Bash; on Windows it runs in Git
  Bash. Needs `hc`, `jq`, `git`, and `gh` on `PATH` (or `FLEET_HC` pointing at
  `hc`).
- `herdr-app/mods/fleet-decisions/`: the Fleet decisions panel, a Herdr app
  mod listing every open ask, where you answer by picking a choice or typing.
  The install copies it into the Herdr app's `mods/` folder.

## How it holds together

A project is a body of work, not a repo. Projects are registered by name in
`~/.fleet/projects`, each with a one-line description the orchestrator routes
requests by and one or more repos the work spans. A repo can belong to several
projects. Each task runs in one of its project's repos, named when it is
spawned if the project has several, and fleet records which.

Each task is a folder in `~/.fleet/tasks/<name>/`: the brief its project lead wrote,
fleet's record of the task, and an append-only status file the worker writes
`done:`, `blocked:`, or `failed:` lines to. A project lead is a task too,
`lead-<project>`, whose status file is what the orchestrator hears. Every
agent runs in its own hc terminal that outlives whoever started it (hc records
the starter as its parent, which is how Herdr nests the agents list), so closing
any session stops nothing: work continues, its reports wait in the status files, and
its replacement picks them up with `bin/fleet ls` and `bin/fleet wait`. hc's
parent never changes, so the replacement's hook labels its tasks
`fleet.parent=<its terminal>`; an agents list that reads that label (a Herdr
`agents` mod clone) nests them under the replacement.

Nothing a worker delivers depends on a project lead remembering to report it.
Once the project lead has handled a task's latest line (verified a PR, read a
report, given up on a failure) and acked it, fleet appends that outcome to the
project lead's status file itself. The project lead adds its own judgement
with `bin/fleet report` for an unprompted note, `bin/fleet report --reply` to
answer a request the top lead passed down, or `bin/fleet report --ask` for a
question only the user can answer.

An ask, whether a project lead's question or a failure fleet passes up, is
kept as a record with any choices offered (`--ask --choice <a>`). You answer
in the orchestrator's chat or in the Fleet decisions panel; either way
`bin/fleet answer` delivers the answer to the project lead and tells the
orchestrator, so it does not ask again.

A delivered PR stays watched until it lands. Every few minutes
(`FLEET_PR_POLL`, 180 seconds) a project lead's watch looks at each PR it has
verified: once one merges, fleet cleans up its task; new review comments,
failing checks, or a conflict with its base become news for the project lead,
which sends a fresh ship worker back to the PR; a PR closed unmerged reaches the
user as a question. Reviewing on GitHub is enough to steer the work.

`bin/fleet digest` says where every task stands, grouped by project: what
needs you, what is underway, what is finished, and what recently landed
(`bin/fleet clean` logs each delivered task to `~/.fleet/landed` before
removing it). `bin/fleet clean` refuses to remove work that has not landed.

No session waits in a loop. `/orchestrate` registers a Stop hook
(`bin/fleet hook`, with Claude Code's `asyncRewake`) that watches the fleet
after every turn a session ends and wakes the idle session when it has news: the top
lead for its project leads' reports and outcomes, a project lead for its
workers. Each session keeps its watch, and which role it has, in
`~/.fleet/sessions/<session id>/`.

To keep the user's conversation quiet, the watch holds news until it settles
(`FLEET_SETTLE`, 60 seconds), so a burst wakes a session once. For the
top lead, only a `reply:` line (a project lead's answer to the user's request),
an `ask:` line (a question or failure), a `prompt:` line (a worker waiting on a
permission prompt), or a stopped
project lead wakes it that soon. PRs ready, findings, and reports wait
until the fleet has been quiet for `FLEET_BATCH` (20 minutes), unless the user
writes first: a `UserPromptSubmit` hook (`bin/fleet hook --prompt`) hands
waiting news over with their message.

## Install

```powershell
./install.ps1        # Windows
```

```bash
./install.sh         # macOS / Linux
```

This copies each template in `herdr-core/templates/` into hc's templates folder
(`%APPDATA%\herdr-core\templates` on Windows,
`~/.config/herdr-core/templates` elsewhere). Confirm with `hc templates`.

The copies are this machine's: edit one there to change what it runs here,
such as a `command:` line naming this machine's models. After the repo's
templates change, rerun the install to sync. It replaces a copy you have not
edited and merges the repo's changes into one you have (`git merge-file`). When
both changed the same lines, it leaves conflict markers in the copy for you to
resolve.

When the Herdr app is installed, the install also puts the Fleet decisions
panel in its `mods/` folder (`~/.config/herdr-app/mods/fleet-decisions`), with a
`config.json` saying where this checkout's fleet is. The panel is fleet's:
each install replaces it whole. Open it
from Herdr's command palette with Fleet decisions; it splits in beside the
focused pane.

## Use

Tasks, worktrees, and reports live under `~/.fleet`. Claude Code trusts a
whole repository, and a worker's worktree there counts as part of its repo, so
trust each repo a project spans once (start Claude Code in it and accept the
prompt). Until then, the first worker in that repo stops on a trust prompt,
which its project lead passes up for you to approve in the worker's tab.

Start a session in this repo, run `/orchestrate`, and make requests. Name the
project or let the orchestrator work it out; it registers new work as a project
with your name and description for it, across whichever repos it spans, starts that project's lead, and
reports outcomes from every project in this one conversation. Each project
lead runs in its own hc terminal, where you can watch it or type to it.

Starting the orchestrator in a Herdr app terminal puts every agent in its space;
anywhere else they appear in a `fleet` space. If the orchestrator's session ends,
start a new one and run `/orchestrate` again: the project leads kept running,
and it picks up their news.
