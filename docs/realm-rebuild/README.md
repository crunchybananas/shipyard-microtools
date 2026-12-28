# Realm · Oakmoot Vale

A small 3D village you build and defend. It runs in any browser with WebGL2, and uses no libraries.

## Play

Serve `docs/` from the repository root, then open <http://127.0.0.1:8743/realm-rebuild/>.

```sh
python3 -m http.server 8743 --bind 127.0.0.1 --directory docs
```

Choose a building, point at the meadow and click. Press **?** for every control. Add `?nightfall` to the address for the raids, or `?town` for a finished town.

## Change it

The game is written in TypeScript here and compiled into `build/`, which is what the page loads. Commit both.

```sh
npm ci
npm run build
npm test
```

`npm test` compiles the game and checks its simulation, saves and models. From the repository root, `node scripts/verify-oakmoot.mjs` plays it in a browser.

- `main.ts` handles input, the camera and the panels. `steps.ts` is the First steps list.
- `sim.ts` runs the village and takes every order. `traffic.ts` moves people and gates.
- `nightfall.ts` is the raid scenario, with `siege.ts`, `assault.ts` and `forecast.ts`.
- `engine.ts` draws with WebGL2. `mesh.ts` unpacks the models.
- `models/*.py` are the Blender scripts behind `models/*.bin`.
- `visit.mjs` plays out the finished town. Add `--write` to save it to `town.json`.
