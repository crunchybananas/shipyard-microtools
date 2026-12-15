// The packed stream is ordered by vertex byte, with a running delta.
// Keep the resulting triangle order identical for picking and rendering.
export function meshLength(data) {
    if (data.length < 9 ||
        data[0] !== 79 ||
        data[1] !== 65 ||
        data[2] !== 75 ||
        data[3] !== 49)
        throw Error("Invalid OAK1 mesh");
    const length = new DataView(data.buffer, data.byteOffset, 8).getUint32(4, true);
    if (!length || length % 36 || length > 16 * 1024 * 1024)
        throw Error("Invalid mesh length");
    return length;
}
export function triangles(delta, length) {
    if (delta.length !== length)
        throw Error("Incomplete mesh");
    const vertices = new Uint8Array(length);
    let previous = 0, i = 0;
    for (let lane = 0; lane < 12; lane++)
        for (let k = lane; k < length; k += 12) {
            previous = (previous + delta[i++]) & 255;
            vertices[k] = previous;
        }
    return vertices;
}
export async function decodeMesh(data) {
    const length = meshLength(new Uint8Array(data));
    const stream = new Blob([new Uint8Array(data, 8)])
        .stream()
        .pipeThrough(new DecompressionStream("gzip"));
    const reader = stream.getReader();
    const bytes = new Uint8Array(length);
    let used = 0;
    while (true) {
        const { done, value } = await reader.read();
        if (done)
            break;
        if (value.length > length - used) {
            await reader.cancel();
            throw Error("Oversized mesh");
        }
        bytes.set(value, used);
        used += value.length;
    }
    return new DataView(triangles(bytes.subarray(0, used), length).buffer);
}
// Static models can share a corner only when its position, normal, colour
// and finish all match. Compare the original integer bytes before decoding.
export function indexMesh(data, tags) {
    const count = data.byteLength / 12;
    if (tags.length !== count || count % 3)
        throw Error("Invalid corner count");
    const mask = 2 ** Math.ceil(Math.log2(2 * count)) - 1;
    const slots = new Uint32Array(mask + 1);
    const ids = new Uint32Array(count);
    const first = new Uint32Array(count);
    const material = new Uint8Array(count);
    let size = 0;
    for (let i = 0; i < count; i++) {
        const at = i * 12;
        const a = data.getUint32(at, true), b = data.getUint32(at + 4, true), c = data.getUint32(at + 8, true), f = tags[i];
        const hash = Math.imul(a ^ Math.imul(b, 0x1b873593), 0x85ebca6b) ^
            Math.imul(c, 0xc2b2ae35) ^
            f;
        let slot = (hash ^ (hash >>> 16)) & mask;
        while (slots[slot]) {
            const j = slots[slot] - 1, k = first[j] * 12;
            if (material[j] === f &&
                data.getUint32(k, true) === a &&
                data.getUint32(k + 4, true) === b &&
                data.getUint32(k + 8, true) === c)
                break;
            slot = (slot + 1) & mask;
        }
        if (!slots[slot]) {
            first[size] = i;
            material[size] = f;
            slots[slot] = ++size;
        }
        ids[i] = slots[slot] - 1;
    }
    return {
        first: first.subarray(0, size),
        tags: material.subarray(0, size),
        indices: size <= 65536 ? new Uint16Array(ids) : ids,
    };
}
// Contact pass clip plane is .87*y-.04 <= 1. Retain whole triangles
// crossing it, with a margin for rounding. Only valid for upright props.
export function foundations(vertices, indices) {
    const kept = indices.slice();
    let n = 0;
    for (let i = 0; i < indices.length; i += 3) {
        const a = indices[i], b = indices[i + 1], c = indices[i + 2];
        if (vertices[a * 9 + 1] > 1.2 &&
            vertices[b * 9 + 1] > 1.2 &&
            vertices[c * 9 + 1] > 1.2)
            continue;
        kept[n++] = a;
        kept[n++] = b;
        kept[n++] = c;
    }
    return kept.subarray(0, n);
}
