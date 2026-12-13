"""Generates the Station's .mcstructure files (little-endian NBT) and custom block files.

Local axes: +Z is forward, low X is the player's right, Y 0 is the floor layer.
"""
import json
import pathlib
import struct

OUT = pathlib.Path(__file__).resolve().parent.parent / "behavior_pack" / "structures"
BLOCK_VERSION = (1 << 24) | (26 << 16) | (70 << 8)  # 1.26.70

BYTE, INT, STRING, LIST, COMPOUND = 1, 3, 8, 9, 10


def text(s):
    b = s.encode()
    return struct.pack("<H", len(b)) + b


def payload(kind, value):
    if kind == BYTE:
        return struct.pack("<b", value)
    if kind == INT:
        return struct.pack("<i", value)
    if kind == STRING:
        return text(value)
    if kind == LIST:
        item, values = value
        return struct.pack("<bi", item, len(values)) + b"".join(payload(item, v) for v in values)
    return b"".join(struct.pack("<b", k) + text(n) + payload(k, v) for n, (k, v) in value.items()) + b"\0"


def state(v):
    if isinstance(v, bool):
        return (BYTE, int(v))
    return (INT, v) if isinstance(v, int) else (STRING, v)


class Box:
    def __init__(self, sx, sy, sz, void=False):
        self.void = void
        self.size = (sx, sy, sz)
        self.blocks = {}

    def set(self, x, y, z, name, **states):
        assert all(0 <= v < s for v, s in zip((x, y, z), self.size)), (x, y, z)
        key = (name if ":" in name else f"minecraft:{name}", tuple(sorted((k.replace("__", ":"), v) for k, v in states.items())))
        self.blocks[(x, y, z)] = key

    def fill(self, xs, ys, zs, name, **states):
        for x in xs:
            for y in ys:
                for z in zs:
                    self.set(x, y, z, name, **states)

    def save(self, filename, folder="station"):
        sx, sy, sz = self.size
        palette, indices = [], []
        for x in range(sx):
            for y in range(sy):
                for z in range(sz):
                    key = self.blocks.get((x, y, z), None if self.void else ("minecraft:air", ()))
                    if key is None:
                        indices.append(-1)
                        continue
                    if key not in palette:
                        palette.append(key)
                    indices.append(palette.index(key))
        entries = [
            {
                "name": (STRING, name),
                "states": (COMPOUND, {k: state(v) for k, v in states}),
                "version": (INT, BLOCK_VERSION),
            }
            for name, states in palette
        ]
        root = {
            "format_version": (INT, 1),
            "size": (LIST, (INT, list(self.size))),
            "structure": (COMPOUND, {
                "block_indices": (LIST, (LIST, [(INT, indices), (INT, [-1] * len(indices))])),
                "entities": (LIST, (COMPOUND, [])),
                "palette": (COMPOUND, {"default": (COMPOUND, {
                    "block_palette": (LIST, (COMPOUND, entries)),
                    "block_position_data": (COMPOUND, {}),
                })}),
            }),
            "structure_world_origin": (LIST, (INT, [0, 0, 0])),
        }
        (OUT / folder).mkdir(parents=True, exist_ok=True)
        (OUT / folder / filename).write_bytes(struct.pack("<b", COMPOUND) + text("") + payload(COMPOUND, root))


ROOT = pathlib.Path(__file__).resolve().parent.parent
HEIGHT = 7  # floor, 5 blocks of air, ceiling
AIR_Y = range(1, 6)
STEP = (29, 17)  # how far each corridor copy sits from the one before (x, z)
USED = set()


def custom(name):
    USED.add(name)
    return f"anomaly:{name}"


def in_shape(x, z):
    """One zigzag: entry leg, turn, hall, turn the other way, exit leg."""
    return ((0 <= x <= 4 and 0 <= z <= 10) or (0 <= x <= 33 and 6 <= z <= 10)
            or (29 <= x <= 33 and 6 <= z <= 16))


def in_chain(x, z):
    return any(in_shape(x - k * STEP[0], z - k * STEP[1]) for k in (-1, 0, 1))


def strip_cells():
    """The guide line in half-block cells: v runs along Z, h along X, d is a bend."""
    cells = {(6, hz): "v" for hz in range(0, 15)}
    cells.update({(hx, 15): "h" for hx in range(7, 64)})
    cells.update({(64, hz): "v" for hz in range(16, 34)})
    cells[(6, 15)] = cells[(64, 15)] = "d"
    return cells


def floor_name(cells, x, z):
    code = "".join(cells.get((2 * x + qx, 2 * z + qz), "0") for qz in (0, 1) for qx in (0, 1))
    return custom(f"floor_{code}")


def column(box, x, z, floor, wall=True, ceiling="ceiling_z"):
    box.set(x, 0, z, floor)
    box.set(x, 6, z, custom(ceiling))
    if wall:
        for y in AIR_Y:
            box.set(x, y, z, custom("wall_base" if y == 1 else "wall_tile"))


def lamp(box, x, z, across, offsets=(-1, 0, 1), lights=(-2, 2), glare=True):
    """A ceiling tube of three blocks, spanning the `across` axis."""
    at = (lambda o: (x + o, z)) if across == "x" else (lambda o: (x, z + o))
    for o in offsets:
        cx, cz = at(o)
        box.set(cx, 6, cz, custom("light_z" if across == "x" else "light_x"))
        if glare and box.blocks[(cx, 0, cz)][0] == "anomaly:floor_0000":
            box.set(cx, 0, cz, custom("floor_glare"))
    for o in lights:  # invisible light blocks keep the Station evenly bright
        cx, cz = at(o)
        box.set(cx, 5, cz, "light_block_15")


def door(box, x, z, facing):
    for y, upper in ((1, False), (2, True)):
        box.set(x, y, z, "iron_door", door_hinge_bit=False, open_bit=False,
                upper_block_bit=upper, minecraft__cardinal_direction=facing)


CLOCK = (7, 3, 6)  # gates coordinates


def poster(box, x, z):
    """2 x 2 painting on the wall behind (x, z); the viewer's left is the lower x."""
    for dx, side in ((0, "l"), (1, "r")):
        box.set(x + dx, 3, z, custom(f"poster_t{side}"))
        box.set(x + dx, 2, z, custom(f"poster_b{side}"))


def slots():
    """Writes the clean and altered piece of every anomaly slot, and where they go."""
    def piece(name, folder, size, cells):
        box = Box(*size)
        for at, block in cells.items():
            box.set(*at, custom(block))
        box.save(f"{name}.mcstructure", folder)

    painting = {(x, y, 0): f"poster_{'bt'[y]}{'lr'[x]}" for x in (0, 1) for y in (0, 1)}
    piece("ticket_gates_2", "clean", (1, 1, 1), {(0, 0, 0): "clock"})
    piece("clock_wrong_time", "anomaly", (1, 1, 1), {(0, 0, 0): "clock_wrong"})
    piece("main_corridor_1", "clean", (2, 2, 1), painting)
    piece("missing_poster", "anomaly", (2, 2, 1), {})
    piece("main_corridor_2", "clean", (1, 1, 3), {(0, 0, z): "light_x" for z in range(3)})
    piece("flickering_lamp", "anomaly", (1, 1, 3), {(0, 0, z): "light_x_off" for z in range(3)})
    # relative to the first corridor copy; corridor slots repeat in every copy
    write_json(ROOT / "tools" / "slots.json", {
        "ticket_gates_2": {"x": -2 + CLOCK[0], "y": CLOCK[1], "z": -8 + CLOCK[2], "everyCopy": False},
        "main_corridor_1": {"x": 16, "y": 2, "z": 6, "everyCopy": True},
        "main_corridor_2": {"x": 15, "y": 6, "z": 7, "everyCopy": True},
    })


def corridor():
    """One zigzag copy. Box X runs from -2 to 35 in module coordinates."""
    box, dx = Box(38, HEIGHT, 17, void=True), 2
    cells = strip_cells()
    for x in range(-2, 36):
        for z in range(17):
            if in_shape(x, z):
                ceiling = "ceiling_x" if 5 <= x <= 28 else "ceiling_z"
                column(box, x + dx, z, floor_name(cells, x, z), wall=False, ceiling=ceiling)
                for y in AIR_Y:
                    box.set(x + dx, y, z, "air")
            elif any(in_chain(x + i, z + k) for i in (-1, 0, 1) for k in (-1, 0, 1)):
                column(box, x + dx, z, custom("floor_0000"))
    for x in (10, 22):  # doors on the right-hand wall of the hall
        for bx in range(x - 1, x + 2):
            for y in range(1, 4):
                box.set(bx + dx, y, 12, "gray_concrete")
        door(box, x + dx, 11, "north")
    lamp(box, 2 + dx, 2, "x")
    lamp(box, 2 + dx, 8, "x")
    for x in (7, 11, 15, 19, 23, 27):
        lamp(box, x + dx, 8, "z")
    lamp(box, 31 + dx, 8, "x")
    lamp(box, 31 + dx, 13, "x")
    for x in (9, 16, 23):
        poster(box, x + dx, 6)
    return box


def gates():
    """Ticket gates: 8 x 6 inside, opening into the corridor. The booth goes at X 1-2 later."""
    box = Box(10, HEIGHT, 8)
    for x in range(10):
        for z in range(8):
            floor = custom("floor_v0v0" if x == 5 and z > 0 else "floor_0000")
            wall = x in (0, 9) or z == 0 or (z == 7 and x in (1, 7, 8))
            column(box, x, z, floor, wall=wall)
    for x in (2, 4, 6, 8):  # cabinets: white body, black top, green screen at the front
        box.fill([x], [1], [3, 4], "smooth_quartz", pillar_axis="y")
        box.set(x, 2, 3, "lime_carpet")
        box.set(x, 2, 4, "black_carpet")
    for x in (3, 7):  # arms on the two side lanes; the middle lane stays open
        box.set(x, 1, 4, "end_rod", facing_direction=4)
    box.set(*CLOCK, custom("clock"))
    for z in (2, 5):
        lamp(box, 3, z, "x", lights=(3, 4))
    return box


def end_cap():
    """Far end of the last exit leg, with the proceed door."""
    box = Box(9, HEIGHT, 2, void=True)
    for x in range(1, 8):
        for z in range(2):
            column(box, x, z, custom("floor_0000"), wall=z == 0)
    for x in range(3, 6):
        for y in range(1, 4):
            box.set(x, y, 1, "gray_concrete")
    door(box, 4, 0, "north")
    return box


def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2) + "\n")


def write_panels():
    def panel(side, z):
        face = {"uv": [0, 0], "uv_size": [16, 16]}
        return {
            "description": {"identifier": f"geometry.anomaly_panel_{side}", "texture_width": 16, "texture_height": 16},
            "bones": [{"name": "panel", "pivot": [0, 0, 0], "cubes": [
                {"origin": [-8, 0, z], "size": [16, 16, 0.5], "uv": {"north": face, "south": face}}
            ]}],
        }

    write_json(ROOT / "resource_pack" / "models" / "blocks" / "anomaly_panels.geo.json", {
        "format_version": "1.12.0",
        "minecraft:geometry": [panel("north", -8), panel("south", 7.5)],
    })


def write_blocks():
    textures, names, sounds = set(), [], {}
    for name in sorted(USED):
        faces = {"*": name}
        if name.startswith("light_"):
            faces = {"*": "ceiling_z", "down": name}
        elif name == "wall_base":
            faces = {"*": "wall_base", "up": "wall_tile", "down": "wall_tile"}
        textures.update(faces.values())
        components = {
            "minecraft:geometry": "minecraft:geometry.full_block",
            "minecraft:material_instances": {
                face: {"texture": f"anomaly:{t}", "render_method": "opaque"} for face, t in faces.items()
            },
        }
        if name in ("light_x", "light_z"):
            components["minecraft:light_emission"] = 15
        if name.startswith(("poster_", "clock")):
            # posters hang on a wall to their north, the clock on a wall to its south
            side = "north" if name.startswith("poster_") else "south"
            components.update({
                "minecraft:geometry": f"geometry.anomaly_panel_{side}",
                "minecraft:material_instances": {
                    "*": {"texture": f"anomaly:{name}", "render_method": "alpha_test", "ambient_occlusion": False}
                },
                "minecraft:collision_box": False,
                "minecraft:selection_box": False,
                "minecraft:light_dampening": 0,
            })
        write_json(ROOT / "behavior_pack" / "blocks" / f"{name}.json", {
            "format_version": "1.26.70",
            "minecraft:block": {
                "description": {"identifier": f"anomaly:{name}", "menu_category": {"category": "construction"}},
                "components": components,
            },
        })
        title = "Station " + ("Floor" if name.startswith("floor_") else name.replace("_", " ").title())
        names.append(f"tile.anomaly:{name}.name={title}")
        sounds[f"anomaly:{name}"] = {"sound": "stone"}
    rp = ROOT / "resource_pack"
    write_json(rp / "blocks.json", {"format_version": [1, 1, 0], **sounds})
    write_json(rp / "textures" / "terrain_texture.json", {
        "resource_pack_name": "anomaly",
        "texture_name": "atlas.terrain",
        "texture_data": {f"anomaly:{t}": {"textures": f"textures/blocks/{t}"} for t in sorted(textures)},
    })
    names += ["item.anomaly:logbook=Logbook", "item.anomaly:logbook_open=Logbook"]
    (rp / "texts").mkdir(exist_ok=True)
    (rp / "texts" / "en_US.lang").write_text("\n".join(names) + "\n")
    write_json(rp / "texts" / "languages.json", ["en_US"])
    write_json(ROOT / "tools" / "textures.json", sorted(textures))


if __name__ == "__main__":
    gates().save("gates.mcstructure")
    corridor().save("corridor_module.mcstructure")
    end_cap().save("end_cap.mcstructure")
    slots()
    write_panels()
    write_blocks()
