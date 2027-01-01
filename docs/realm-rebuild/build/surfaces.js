// Finish codes for the building palette in craft.py and houses.py.
// Keep the baked colour for picking, distant views and window emissions.
export const finish = {
    plain: 0,
    stone: 1,
    plaster: 2,
    brass: 3,
    iron: 4,
    post: 5,
    lintel: 6,
    rail: 7,
    brace: 8,
    runoff: 9,
};
const blocks = new Set([
    0xa49983, 0x978e82, 0xb1a48d, 0x978775, 0x8e8882, 0x8d8475, 0x716860,
    0xd5be9e, 0x9f8c72, 0x888279, 0x9c9180, 0x927e6d, 0xaba08b, 0x977e68,
    0xc5a079, 0xe8c798, 0x746555, 0xb9aa8c,
]);
const wash = new Set([
    0xeac598, 0xf7ddb2, 0xe9b17a, 0xf0e7cf, 0xf9e6be, 0xdfb073, 0xffce92,
    0xffdfab,
]);
const bright = new Set([
    0xe4a144, 0xd69244, 0xe2ac52, 0xad7337, 0xc28745, 0xb47c37, 0xb07134,
]);
const forged = new Set([0x303136, 0x394046, 0x272d36, 0x2e353d, 0x302e32]);
const oak = new Set([
    0x633927, 0x392828, 0x987357, 0x9e5429, 0x643621, 0x7e4524, 0x562f24,
    0x75442c, 0x614433, 0x764732, 0x964522, 0x3f2925, 0x67412a, 0x532f22,
    0x9f6940, 0x714323,
]);
// Door boards and split poles use the same scalar tint as Blender.
function stains(base) {
    const channels = [base >> 16, (base >> 8) & 255, base & 255];
    // All three rounded channels must allow the same multiplier.
    return (c) => Math.max(0.69, ((c >> 16) - 0.5) / channels[0], (((c >> 8) & 255) - 0.5) / channels[1], ((c & 255) - 0.5) / channels[2]) <=
        Math.min(1.27, ((c >> 16) + 0.5) / channels[0], (((c >> 8) & 255) + 0.5) / channels[1], ((c & 255) + 0.5) / channels[2]);
}
const leaf = stains(0x90502a), palisade = stains(0x8d4a29);
const door = ["cottage", "loft", "gallery", "porch"].map((name, i) => ({
    name,
    colors: stains([0x955029, 0x32566b, 0x235043, 0x276265][i]),
}));
export function finishes(name, data) {
    if (!/^(survey[A-Za-z]+|worksRibs|worksRafters|banner[A-Za-z]+|gatebadge|gate|belfry|charterstaff|charterseal|leaf[012]|return[12]|wall[012]|cottage|loft|gallery|porch|tollhouse|hall|bakehouse|mill|depot|wood|quarry|watchwood|watchstone)$/.test(name))
        return;
    const handles = name.startsWith("leaf") || name.startsWith("return");
    const planks = handles
        ? leaf
        : name.startsWith("wall")
            ? palisade
            : door.find((d) => d.name === name)?.colors;
    const tags = new Uint8Array(data.byteLength / 12);
    for (let i = 0; i < data.byteLength; i += 36) {
        const c = data.getUint16(i + 9) * 256 + data.getUint8(i + 11);
        let tag = 0;
        if (blocks.has(c))
            tag = finish.stone;
        else if (wash.has(c))
            tag = finish.plaster;
        else if (bright.has(c))
            tag = finish.brass;
        else if (forged.has(c))
            tag = finish.iron;
        else if (planks?.(c))
            tag = finish.post;
        else if (handles && c === 0x543021)
            tag = finish.brace;
        else if (oak.has(c)) {
            // Align flat sawn faces with the longest dimension of the timber.
            const span = (j) => {
                const a = data.getInt16(i + j, true), b = data.getInt16(i + j + 12, true), c = data.getInt16(i + j + 24, true);
                return Math.max(a, b, c) - Math.min(a, b, c);
            };
            const x = span(0), y = span(2), z = span(4);
            tag =
                y >= Math.max(x, z) ? finish.post : x > z ? finish.lintel : finish.rail;
        }
        if (tag)
            tags.fill(tag, i / 12, i / 12 + 3);
    }
    return tags;
}
