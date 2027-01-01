import {
  fairCount,
  stoneArch,
  stoneEarned,
  fairMarket,
  honored,
  villageNames,
  guests,
  fairMeals,
  type Destination,
  type Frost,
} from "./frost.js";
import { yardPoint, type Site, type State } from "./sim.js";

export function thirdLight(f: Frost) {
  return (
    f.outcome === "spring" &&
    fairCount(f) === 3 &&
    f.lanternYears?.at(-1)?.year === f.year
  );
}
export function book(f: Frost) {
  const years = f.lanternYears ?? [];
  const list = villageNames
    .map((name, i) => {
      const lit = honored(f, i);
      const record = years.find((a) => a.to === i);
      return (
        '<span class="' +
        (lit ? "lit" : "") +
        '">' +
        (lit ? "✦ " : "◇ ") +
        name +
        (record
          ? "<small>Year " +
            record.year +
            " · " +
            record.served +
            "/" +
            fairMeals +
            "</small>"
          : "") +
        (stoneArch(f, i) ? '<small class="stoneLit">Stone arch</small>' : "") +
        "</span>"
      );
    })
    .join("");
  const stone = years.reduce((sum, a) => sum + stoneEarned(a), 0);
  const total =
    years.length === 3
      ? '<p class="feasts">First lanterns · ' +
        years.reduce((sum, a) => sum + a.served, 0) +
        " of " +
        fairMeals * 3 +
        " meals served · " +
        years.reduce(
          (sum, a) => sum + (a.masons ? 0 : a.served * guests[a.to].reward),
          0,
        ) +
        " crowns" +
        (stone ? " & " + stone + " stone" : "") +
        " across the three fairs</p>"
      : "";
  return '<div class="litMarkets">' + list + "</div>" + total;
}
export type MarketStop = { site: Site; to: Destination; line: string };
// Work with the town the player actually built, including rotated markets
// and the possibility of a demolished site. Never create a missing market.
export function procession(s: State) {
  const f = s.frost!;
  const stops: MarketStop[] = [];
  for (const to of [0, 1, 2] as const) {
    const h = fairMarket(s, to, false);
    if (!h || !honored(f, to)) continue;
    const win = f.lanternYears?.find((a) => a.to === to);
    const line =
      guests[to].name +
      (stoneArch(f, to) ? " · Stone arch" : "") +
      (win ? " · Year " + win.year + " · " + win.served + " suppers" : "");
    stops.push({ site: h, to, line });
  }
  return stops;
}
export function eveningCamera(
  stop: MarketStop,
  fraction: number,
  aspect: number,
) {
  const { site, to } = stop;
  const progress = fraction * fraction * (3 - 2 * fraction);
  // Enter through Oakmoot's lanterns, come down to the guest table at
  // Alderbank and end on a crane shot above Eastmere's rooftops.
  const p = yardPoint(site, 0, to === 1 ? 2.18 : 1.55);
  const angle = Math.atan2(p.x - site.x, p.z - site.z);
  const yaw =
    angle +
    [-0.39 + 0.29 * progress, -0.16 - 0.29 * progress, 0.41 + 0.35 * progress][
      to
    ];
  const pitch = [
    0.48 - 0.17 * progress,
    0.34 - 0.075 * progress,
    0.38 + 0.449 * progress,
  ][to];
  const dist = Math.max(
    [13.85 - 1.31 * progress, 10.43 - 0.69 * progress, 13.2 + 15.7 * progress][
      to
    ],
    (to === 1 ? 7.8 : 9.7) / aspect,
  );
  return { ...p, pitch, dist, yaw };
}
