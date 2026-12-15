import { marketMesh } from "./build/picking.js";
import { canopies } from "./build/sim.js";
import { readMesh } from "./mesh-reader.mjs";
export const tops = canopies.map((_, i) => {
  const b = readMesh(
    new URL("./models/market" + (i || "") + ".bin", import.meta.url),
  );
  const mesh = new DataView(b.buffer, b.byteOffset, b.byteLength);
  marketMesh(mesh, i);
  let high = 0;
  for (let j = 0; j < mesh.byteLength; j += 12)
    high = Math.max(high, mesh.getInt16(j + 2, true) / 2048);
  return high;
});
