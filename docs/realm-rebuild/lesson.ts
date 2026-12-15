import { complete, type State, type Plan } from "./sim.js";
export const approachPlans: Plan[] = [-6, -12, 0].map((x) => ({
  x,
  z: 3,
  vertical: false,
  kind: x === -6 ? "gate" : "wall",
}));
export function starter(s: State) {
  return s.sites.length === 5 &&
    approachPlans.every((p) =>
      s.sites.some(
        (h) =>
          h.kind === p.kind &&
          h.x === p.x &&
          h.z === 3 &&
          !h.vertical &&
          h.hp &&
          !h.repair &&
          !h.request &&
          h.schedule !== "Hold" &&
          !h.fittingGate,
      ),
    )
    ? s.sites.find((h) => h.kind === "gate")
    : undefined;
}
// Only the prompts live here. Construction, dispatch and crossings use the normal command stream.
export class Lesson {
  placed = false;
  around = 0;
  through = 0;
  walker = "";
  resumeSpeed = false;
  // Observe every tick, including short crossings between rendered frames.
  observe(s: State) {
    const h = starter(s);
    if (!h || !this.placed) return;
    const w = s.workers.find(
      (w) =>
        w.job === h.id &&
        (w.phase === "Crossing" || w.phase === "Crossing out"),
    );
    if (!w) return;
    this.walker = w.name;
    if (h.open && this.around) this.through = w.id;
    else if (!h.open) this.around = w.id;
  }
  update(s: State, detour: number) {
    const stage = (action: string, status: string, hint: string) => ({
      action,
      status,
      hint,
    });
    if (!this.placed)
      return stage(
        "place",
        "1 · Build the mill gate",
        "Two walls will flank the arch",
      );
    const h = starter(s);
    if (!h) return stage("", "Gate tour paused", "Exit to check your projects");
    const built = s.sites.slice(2).filter(complete).length;
    if (built < 3)
      return stage(
        "",
        "1 · Raising the gate · " + built + "/3",
        "Watch the crew bring timber from the mill",
      );
    if (h.swing !== undefined)
      return stage(
        "",
        h.open ? "4 · Opening the gate" : "2 · Closing the gate",
        h.open ? "Watch the doors fold back" : "Watch the path change",
      );
    if (h.closing)
      return stage(
        "",
        "2 · Waiting to close",
        "Let the last worker clear the arch",
      );
    const w = s.workers.find(
      (w) =>
        w.job === h.id &&
        ["Approaching", "Crossing", "Crossing out"].includes(w.phase),
    );
    if (w) {
      return stage(
        "",
        w.name +
          (w.phase === "Approaching"
            ? " approaches"
            : h.open
              ? " takes the shortcut"
              : " goes around"),
        h.open
          ? "Open gate · 2 m across"
          : "Closed gate · " + detour + " m around",
      );
    }
    if (!h.open)
      return this.around
        ? stage(
            "toggle",
            "4 · Reopen the gate",
            this.walker + " walked " + detour + " m around the wall",
          )
        : stage(
            "cross",
            "3 · Test the detour",
            "Closed gate · " + detour + " m around",
          );
    if (this.through)
      return stage(
        "found",
        "Gate tour complete",
        this.walker + " crossed in 2 m · preview a town",
      );
    return this.around
      ? stage("cross", "5 · Test the shortcut", "Open gate · only 2 m across")
      : stage(
          "toggle",
          "2 · Close the gate",
          "Watch the route change on the ground",
        );
  }
}
