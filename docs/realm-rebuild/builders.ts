import {
  complete,
  labels,
  projectDue,
  type Point,
  type Site,
  type State,
} from "./sim.js";
import { duration } from "./staging.js";
type Worker = State["workers"][number];
export const task = (h: Site) =>
  h.fittingGate
    ? "Gate"
    : h.upgrade
      ? "Masonry"
      : h.repair
        ? "Repair"
        : h.bakery
          ? "Bakehouse"
          : h.lodge
            ? "Guild lodge"
            : labels[h.kind];
export function currentBuild(s: State, w: Worker) {
  if (!w.job || w.phase === "Clearing" || w.phase === "Returning" || w.blocked)
    return;
  const h = s.sites.find((h) => h.id === w.job);
  return h && !h.request && projectDue(h) ? h : undefined;
}
export function stage(w: Worker, h: Site) {
  if (w.phase === "Building")
    return Math.floor((h.work * 100) / duration) + "% built";
  if (w.phase === "Delivering") return "Unloading";
  if (w.timber || w.stone) return "Hauling";
  return "Fetching";
}
export function builderList(s: State, selected: number) {
  return s.workers
    .flatMap((w) => {
      if (selected && w.job !== selected) return [];
      const h = currentBuild(s, w);
      return h ? [{ w, h }] : [];
    })
    .slice(0, 3);
}
// Keep the camera on the working side of the scaffold, including repairs.
// The unload is the first stationary phase. Once the last board goes up,
// hold that view briefly even if the builder immediately starts a new job.
export function siteView(
  h: Site,
  p: Point,
  prev: number,
  width: number,
  height: number,
) {
  const yaw = Math.atan2(p.x - h.x, p.z - h.z) + 0.38;
  const tall = h.kind === "hall" || h.belfry;
  const low = h.kind === "farm" || (h.kind === "wall" && !h.fittingGate);
  return {
    x: h.x + (p.x - h.x) * 0.18,
    z: h.z + (p.z - h.z) * 0.18,
    yaw: prev + Math.atan2(Math.sin(yaw - prev), Math.cos(yaw - prev)),
    pitch: low ? 0.57 : tall ? 0.42 : 0.355,
    dist: Math.max(
      tall ? 17 : low ? 10 : 12.4,
      ((tall ? 10 : 7.9) * height) / width,
      height < 480 ? (tall ? 26 : 16) : 0,
    ),
  };
}
export type BuildWatch = {
  worker: number;
  site: number;
  name: string;
  kind: string;
  view: { x: number; z: number; yaw: number; pitch: number; dist: number };
  selected: number;
  pace?: number;
  finished?: number;
  atSite?: boolean;
};
export function buildState(s: State, show: BuildWatch) {
  const site = s.sites.find((h) => h.id === show.site);
  if (!site) return "lost";
  if (complete(site) && !projectDue(site)) return "finished";
  const w = s.workers.find((w) => w.id === show.worker);
  if (!w || currentBuild(s, w) !== site) return "lost";
  return w.phase === "Delivering" || w.phase === "Building"
    ? "site"
    : "on foot";
}
export class Builders {
  private signature = "";
  private layer = document.getElementById("builders")!;
  constructor(private start: (worker: number, site: number) => void) {}
  show(s: State, visible: boolean, selected: number, portraits: string[]) {
    const group = visible ? builderList(s, selected) : [];
    const signature = group
      .map(({ w, h }) => w.id + "/" + h.id + "/" + task(h))
      .join("-");
    if (this.signature !== signature) {
      this.signature = signature;
      this.layer.hidden = !group.length;
      this.layer.replaceChildren(
        ...group.map(({ w, h }) => {
          const el = document.createElement("button");
          el.type = "button";
          el.dataset.worker = String(w.id);
          el.dataset.site = String(h.id);
          el.setAttribute(
            "aria-label",
            "Watch " + w.name + " · " + task(h) + " #" + h.id,
          );
          const portrait = new Image();
          portrait.src = portraits[w.id - 1];
          portrait.alt = "";
          const name = document.createElement("strong");
          name.textContent = w.name;
          const detail = document.createElement("span");
          el.append(portrait, name, detail);
          el.onclick = () => this.start(w.id, h.id);
          return el;
        }),
      );
    }
    for (const [i, { w, h }] of group.entries()) {
      const el = this.layer.children[i];
      const state = stage(w, h);
      const title = w.name + " · " + w.phase + " · " + task(h);
      const text =
        innerWidth < 570
          ? w.phase === "Building"
            ? state
            : task(h)
          : state + " · " + task(h);
      if (el.lastElementChild!.textContent !== text)
        el.lastElementChild!.textContent = text;
      if (el.getAttribute("title") !== title) el.setAttribute("title", title);
    }
  }
}
