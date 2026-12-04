// Fleet decisions: every open ask the project leads filed (bin/fleet's
// tell_orchestrator), answered here with `fleet answer`, the same command the
// orchestrator runs when the user answers in chat. fleet itself delivers the
// answer and closes the ask; this panel only lists and sends.
//
// Where fleet lives comes from props {home, fleet, bash} when given (the
// verify-fleet harness), else from config.json, which the install writes.
import { View, div } from "gpui-kit";
import { h_flex, v_flex, Button, InputState, Input } from "gpui-base";
import { appHome, checking, exec, nextCommand, props, readTextFile, theme, watchFolder } from "herdr";
import * as fs from "fs/promises";

const SAMPLE = [
  { id: "web-1", question: "Which database should the cache use?", choices: ["Postgres", "SQLite"], asked: "" },
  { id: "web-2", question: "Ship it behind a flag?", choices: [], asked: "" },
];

async function openAsks(home) {
  const tasks = `${home}/tasks`;
  const leads = (await fs.readdir(tasks).catch(() => [])).filter((name) => name.startsWith("lead-"));
  const files = (await Promise.all(leads.map(async (lead) => {
    const dir = `${tasks}/${lead}/asks`;
    const names = await fs.readdir(dir).catch(() => []);
    return names.filter((name) => /^\d+\.json$/.test(name)).map((name) => `${dir}/${name}`);
  }))).flat();
  const asks = await Promise.all(files.map((file) => readTextFile(file).then(JSON.parse).catch(() => null)));
  return asks.filter((ask) => ask && !ask.answered)
    .sort((a, b) => a.asked.localeCompare(b.asked) || a.id.localeCompare(b.id, undefined, { numeric: true }));
}

// Whether a watch batch can have changed an ask. Every task's status and meta
// live under the watched folder too, and change far more often. A new asks
// folder counts: on Linux its first file can land before the watch reaches it.
const touchesAsks = (paths, root) =>
  paths.some((path) => /[\\/]asks([\\/]|$)/.test(path) || path.replace(/\\/g, "/").replace(/\/$/, "") === root);

export default class FleetDecisions extends View {
  init(_props, cx) {
    this.asks = [];
    this.selected = null; // an ask id
    this.choice = null; // index into the selected ask's choices
    this.sending = false;
    this.error = "";
    this.input = InputState.new({ placeholder: "Or type an answer" });
    this.input.on("change", (_e, cx) => {
      if (this.input.value()) this.choice = null;
      cx.notify();
    });
    this.input.on("submit", (_e, cx) => this.send(cx));
    if (checking()) {
      this.asks = SAMPLE;
      this.selected = SAMPLE[0].id;
      return;
    }
    cx.spawn(async (cx) => {
      const given = props() ?? {};
      this.config = given.home ? given
        : await readTextFile(`${appHome()}/mods/fleet-decisions/config.json`).then(JSON.parse).catch(() => null);
      if (!this.config) {
        this.error = "fleet is not installed for this panel: run fleet's install script.";
        cx.notify();
        return;
      }
      const root = `${this.config.home}/tasks`.replace(/\\/g, "/");
      await this.reload(cx);
      for (;;) {
        // The watch can be reclaimed or refused; fall back to a slow poll.
        const paths = await watchFolder(root).catch(() => cx.sleep(5000).then(() => [root]));
        if (touchesAsks(paths, root)) await this.reload(cx);
      }
    });
    cx.spawn(async (cx) => {
      for (;;) {
        this.command(await nextCommand(), cx);
        cx.notify();
      }
    });
  }

  async reload(cx) {
    const asks = await openAsks(this.config.home);
    if (JSON.stringify(asks) === JSON.stringify(this.asks)) return;
    this.show(asks);
    cx.notify();
  }

  show(asks) {
    this.asks = asks;
    if (!asks.some((ask) => ask.id === this.selected)) this.select(asks[0]?.id ?? null);
  }

  // Named commands, so the verify-fleet harness can drive the panel:
  // select-<id>, choose-<n> (1-based), send.
  command(name, cx) {
    let m;
    if ((m = /^select-(.+)$/.exec(name))) this.select(m[1]);
    else if ((m = /^choose-(\d+)$/.exec(name))) this.choose(Number(m[1]) - 1);
    else if (name === "send") this.send(cx);
  }

  select(id) {
    if (id === this.selected) return;
    this.selected = id;
    this.choice = null;
    this.error = "";
    this.input.set_value("");
  }

  choose(index) {
    this.choice = index;
    this.input.set_value("");
  }

  answer() {
    const ask = this.asks.find((a) => a.id === this.selected);
    const typed = this.input.value().trim();
    return ask && (typed || ask.choices[this.choice] || "");
  }

  send(cx) {
    const answer = this.answer();
    if (!answer || this.sending) return;
    const id = this.selected;
    const { bash, fleet, home } = this.config;
    this.sending = true;
    this.error = "";
    cx.spawn(async (cx) => {
      // fleet reads FLEET_HOME from its environment, which exec cannot set.
      // hc send waits out a draft the user is typing in the lead's terminal.
      const r = await exec(bash, ["-c", 'FLEET_HOME="$1" exec "$0" "$2" answer "$3" "$4"', bash, home, fleet, id, answer],
        { timeout: 120000 }).catch((e) => ({ code: 1, stderr: String(e?.message ?? e) }));
      this.sending = false;
      // The watch would drop an answered ask too; dropping it here is instant.
      if (r.code === 0) this.show(this.asks.filter((ask) => ask.id !== id));
      else this.error = (r.stderr || r.stdout || `fleet answer exited ${r.code}`).trim();
      cx.notify();
    });
    cx.notify();
  }

  render() {
    const t = theme();
    const pill = (id, label, on, onClick) => Button.new(id).px(8).py(3).rounded(5)
      .bg(on ? t.accent : t.raised).text_color(on ? t.accent_foreground : t.foreground)
      .hover((s) => s.bg(on ? t.accent : t.hover)).focus((s) => s.border_1().border_color(t.accent))
      .cursor_pointer().on_click(onClick).child(label);
    const card = (ask) => {
      const open = ask.id === this.selected;
      return v_flex().id(`ask-${ask.id}`).p(8).gap(6).rounded(6).border_1()
        .border_color(open ? t.accent : t.border).bg(t.background).cursor_pointer()
        .on_click((_e, cx) => { this.select(ask.id); cx.notify(); })
        .child(div().text_size(11).text_color(t.dim).child(ask.id))
        .child(div().text_color(t.foreground).child(ask.question))
        .when(ask.choices.length > 0, (el) => el.child(h_flex().flex_wrap().gap(4).children(
          ask.choices.map((choice, i) => pill(`choice-${ask.id}-${i}`, choice, open && this.choice === i,
            (_e, cx) => { cx.stop_propagation(); this.select(ask.id); this.choose(i); cx.notify(); })))))
        .when(open, (el) => el
          .child(h_flex().gap(6)
            .child(div().id("answer").flex_1().min_w(0).h(30).px(8).flex().items_center().rounded(5)
              .border_1().border_color(t.input).cursor_text()
              .on_click((_e, cx) => cx.stop_propagation())
              .child(Input.new(this.input).h_full().text_color(t.foreground)))
            .child(pill("send", this.sending ? "Sending…" : "Send", !!this.answer() && !this.sending,
              (_e, cx) => { cx.stop_propagation(); this.send(cx); }).disabled(!this.answer() || this.sending)))
          .when(!!this.error, (el) => el.child(div().text_color(t.blocked).child(this.error))));
    };
    return v_flex().id("fleet-decisions").size_full().min_h(0).p(10).gap(8)
      .bg(t.surface).text_color(t.foreground).text_size(13)
      .child(h_flex().gap(6).items_center()
        .child(div().font_semibold().text_size(15).child("Decisions"))
        .child(div().text_color(t.dim).child(this.asks.length ? String(this.asks.length) : "")))
      .when(!this.asks.length, (el) => el.child(div().text_color(this.error ? t.blocked : t.muted)
        .child(this.error || "No open decisions.")))
      .child(v_flex().id("asks").flex_1().min_h(0).overflow_y_scrollbar().gap(6).children(this.asks.map(card)));
  }
}
