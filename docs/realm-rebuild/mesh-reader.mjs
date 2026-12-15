import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { meshLength, triangles } from "./build/mesh.js";
export function readMesh(url) {
  const data = readFileSync(url);
  const length = meshLength(data);
  return Buffer.from(
    triangles(gunzipSync(data.subarray(8), { maxOutputLength: length }), length)
      .buffer,
  );
}
