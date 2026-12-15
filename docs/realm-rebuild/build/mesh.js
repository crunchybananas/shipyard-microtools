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
