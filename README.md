# fleet

One agent you talk to, running a fleet of agents across your projects. You
give the **orchestrator** a request; it hands it to that project's **project
lead**, which splits the work into tasks and hands each to a **worker**, checks
what comes back, and passes up plain outcomes. Workers make every change:

- **implement** builds the change in its own git worktree and pushes the branch.
- **ship** is a fresh agent that never saw the build. It proves the change and
  files the PR, then returns whenever the PR needs work. `ship-quick` builds
  and ships a small change in one pass.
- **investigate** is read-only and answers one question in a report.
  `investigate-quick` does narrow lookups on Sonnet.

Agents run in [hc](https://herdr.dev) (Herdr Core) terminals. The orchestrator
and project leads run on Claude Code; each worker runs whatever its template
names.

## Install

```powershell
./install.ps1        # Windows
```

```bash
./install.sh         # macOS / Linux
```

This copies the worker templates into hc's templates folder (check with
`hc templates`). The copies belong to this machine, so you can edit one there,
for example to change a model. Rerun the install after the repo's templates
change: it merges the repo's changes into copies you have edited. If the
Herdr app is installed, it also adds the Fleet decisions panel.

fleet needs `hc`, `jq`, `git` and `gh` on `PATH`. On Windows it runs in Git
Bash. Clone with Developer Mode on and `core.symlinks=true` so the skill links
under `.claude/skills/` check out as links. `ship-quick` also needs `pi`.

## Use

Start Claude Code in this repo, run `/orchestrate`, and make requests. Name the
project, or let the orchestrator work it out or register it. Each project lead
runs in its own hc terminal, where you can watch it or type to it.

- **Nothing stops when a session closes.** Run `/orchestrate` in a new session
  and it picks up the news.
- **Questions for you** come up in the chat and in the **Fleet decisions** panel
  (open it from Herdr's command palette). Answer in either place; the other
  stays in sync.
- **PRs stay watched until they merge.** Review comments, failing checks and
  conflicts send a ship worker back. Reviewing on GitHub is enough to steer
  the work.
- **`/digest`** shows where every task stands, by project.
- **Trust each repo once in Claude Code.** Until you do, the first worker
  there stops on the trust prompt, and you approve it in that worker's tab.

## Layout

- `.agents/skills/`: `orchestrate` (the protocol for the orchestrator and
  project leads), `digest`, and `verify-fleet` (proves changes to fleet
  against the real hc, using stub workers). They are linked into
  `.claude/skills/`.
- `bin/fleet`: the mechanics, such as projects, tasks, worktrees, launching,
  watching and cleanup. `fleet help` lists the commands.
- `herdr-core/templates/`: one hc template per kind of worker. Its `command:`
  line picks the harness and model, and its description tells a project lead
  when to use it.
- `herdr-core/brief.md`: the brief skeleton every task starts from.
- `herdr-app/mods/fleet-decisions/`: the Fleet decisions panel.

State lives in `~/.fleet` (`$FLEET_HOME`). Each task gets a folder holding its
brief and a status file that its worker appends to. A project lead is itself
a task, `lead-<project>`, and its status file is what the orchestrator hears.
