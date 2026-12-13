"""Generates the Station's .mcstructure files (little-endian NBT), vanilla blocks only.

Local axes: +Z is forward, low X is the player's right, Y 0 is the floor layer.
"""
import pathlib
import struct

OUT = pathlib.Path(__file__).resolve().parent.parent / "behavior_pack" / "structures" / "station"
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
    def __init__(self, sx, sy, sz):
        self.size = (sx, sy, sz)
        self.blocks = {}

    def set(self, x, y, z, name, **states):
        assert all(0 <= v < s for v, s in zip((x, y, z), self.size)), (x, y, z)
        key = (f"minecraft:{name}", tuple(sorted((k.replace("__", ":"), v) for k, v in states.items())))
        self.blocks[(x, y, z)] = key

    def fill(self, xs, ys, zs, name, **states):
        for x in xs:
            for y in ys:
                for z in zs:
                    self.set(x, y, z, name, **states)

    def save(self, filename):
        sx, sy, sz = self.size
        palette, indices = [], []
        for x in range(sx):
            for y in range(sy):
                for z in range(sz):
                    key = self.blocks.get((x, y, z), ("minecraft:air", ()))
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
        OUT.mkdir(parents=True, exist_ok=True)
        (OUT / filename).write_bytes(struct.pack("<b", COMPOUND) + text("") + payload(COMPOUND, root))


HEIGHT = 7  # floor, 5 blocks of air, ceiling
AIR_Y = range(1, 6)
WALL, CEILING, BACKING = "quartz_bricks", "iron_block", "gray_concrete"
TUBE = {"facing_direction": 4}  # end rod lying along X


def lamp(box, z, tube_xs, light_xs):
    for x in tube_xs:
        box.set(x, 5, z, "end_rod", **TUBE)
    for x in light_xs:  # invisible light blocks keep the Station evenly bright
        box.set(x, 5, z, "light_block_15")


def door(box, x, z, facing):
    for y, upper in ((1, False), (2, True)):
        box.set(x, y, z, "iron_door", door_hinge_bit=False, open_bit=False,
                upper_block_bit=upper, minecraft__cardinal_direction=facing)


def corridor():
    """One 24-block module. X: backing, wall, 5 of corridor, wall, backing."""
    box = Box(9, HEIGHT, 24)
    zs = range(24)
    box.fill(range(1, 8), [0], zs, "polished_diorite")
    box.fill([5], [0], zs, "yellow_concrete")  # tactile strip, left of center
    box.fill(range(1, 8), [6], zs, CEILING)
    box.fill([1, 7], AIR_Y, zs, WALL)
    for z in (5, 17):  # doors on the right-hand wall
        box.fill([0], range(1, 4), range(z - 1, z + 2), BACKING)
        door(box, 1, z, "east")
    for z in range(2, 24, 4):
        lamp(box, z, range(3, 6), [2, 6])
    return box


def gates():
    """Ticket gates: 8 x 6 inside, opening into the corridor. The booth goes at X 1-2 later."""
    box = Box(10, HEIGHT, 8)
    box.fill(range(10), [0], range(8), "polished_diorite")
    box.fill([5], [0], range(1, 8), "yellow_concrete")
    box.fill(range(10), [6], range(8), CEILING)
    box.fill([0, 9], AIR_Y, range(8), WALL)
    box.fill(range(1, 9), AIR_Y, [0], WALL)
    box.fill([1, 7, 8], AIR_Y, [7], WALL)  # corridor opening is X 2-6
    for x in (2, 4, 6, 8):  # cabinets: white body, black top, green screen at the front
        box.fill([x], [1], [3, 4], "smooth_quartz", pillar_axis="y")
        box.set(x, 2, 3, "lime_carpet")
        box.set(x, 2, 4, "black_carpet")
    for x in (3, 7):  # arms on the two side lanes; the middle lane stays open
        box.set(x, 1, 4, "end_rod", **TUBE)
    for z in (2, 5):
        lamp(box, z, [2, 3, 4], [6, 7])
    return box


def end_cap():
    """Far end of the corridor with the proceed door."""
    box = Box(9, HEIGHT, 2)
    box.fill(range(1, 8), [0], range(2), "polished_diorite")
    box.fill(range(1, 8), [6], range(2), CEILING)
    box.fill(range(1, 8), AIR_Y, [0], WALL)
    box.fill(range(3, 6), range(1, 4), [1], BACKING)
    door(box, 4, 0, "north")
    return box


if __name__ == "__main__":
    gates().save("gates.mcstructure")
    corridor().save("corridor_module.mcstructure")
    end_cap().save("end_cap.mcstructure")
