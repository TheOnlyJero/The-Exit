"""Writes resource_pack/ui/server_form.json: the Logbook's book screen.

Only forms whose title starts with TITLE_MARK get the book; every other form stays vanilla.
"""
import json
import pathlib

TITLE_MARK = "§a§n§r"  # must match report_form.js
INK = [0.09, 0.09, 0.09]


def title_is_book(wanted):
    same = f"((#title_text - '{TITLE_MARK}') = #title_text)"
    return [
        {"binding_name": "#title_text"},
        {"binding_type": "view",
         "source_property_name": f"(not {same})" if wanted else same,
         "target_property_name": "#visible"},
    ]


def states(default, hover, extra):
    """The three looks of a button: idle, highlighted, pressed."""
    out = []
    for name, texture in (("default", default), ("hover", hover), ("pressed", hover)):
        look = {"type": "image", "texture": texture} if texture else {"type": "panel"}
        look["size"] = ["100%", "100%"]
        look["controls"] = extra
        out.append({name: look})
    return out


row_text = [{"text": {
    "type": "label", "text": "#form_button_text", "color": INK, "layer": 2,
    "anchor_from": "left_middle", "anchor_to": "left_middle", "offset": [18, 0],
    "bindings": [{"binding_name": "#form_button_text", "binding_type": "collection",
                  "binding_collection_name": "form_buttons"}],
}}]

ui = {
    "namespace": "server_form",
    "main_screen_content": {
        "type": "panel",
        "size": [0, 0],
        "controls": [{"server_form_factory": {
            "type": "factory",
            "control_ids": {
                "long_form": "@server_form.anomaly_long_form_switch",
                "custom_form": "@server_form.custom_form",
            },
        }}],
    },
    "anomaly_long_form_switch": {
        "type": "panel",
        "size": ["100%", "100%"],
        "controls": [
            {"vanilla@server_form.anomaly_vanilla_form": {}},
            {"book@server_form.anomaly_book": {}},
        ],
    },
    "anomaly_vanilla_form": {
        "type": "panel",
        "size": ["100%", "100%"],
        "bindings": title_is_book(False),
        "controls": [{"form@server_form.long_form": {}}],
    },
    "anomaly_book": {
        "type": "image",
        "texture": "textures/ui/anomaly_logbook",
        "size": [150, 190],
        "layer": 2,
        "bindings": title_is_book(True),
        "controls": [
            {"question": {
                "type": "label", "text": "#form_text", "color": INK, "layer": 2,
                "anchor_from": "top_middle", "anchor_to": "top_middle", "offset": [5, 40],
                "bindings": [{"binding_name": "#form_text"}],
            }},
            {"rows": {
                "type": "stack_panel", "orientation": "vertical", "size": [122, "100%c"], "layer": 2,
                "anchor_from": "top_left", "anchor_to": "top_left", "offset": [19, 53],
                "factory": {"name": "buttons", "control_ids": {"button": "@server_form.anomaly_row"}},
                "collection_name": "form_buttons",
                "bindings": [{"binding_name": "#form_button_contents",
                              "binding_name_override": "#collection_length"}],
            }},
            {"close@server_form.anomaly_close": {}},
        ],
    },
    "anomaly_row@common.button": {
        "$pressed_button_name": "button.form_button_click",
        "size": [122, 20],
        "bindings": [{"binding_type": "collection_details", "binding_collection_name": "form_buttons"}],
        "controls": states(None, "textures/ui/anomaly_row_hover", row_text),
    },
    "anomaly_close@common.button": {
        "$pressed_button_name": "button.menu_exit",
        "size": [20, 10],
        "layer": 3,
        "anchor_from": "top_left",
        "anchor_to": "top_left",
        "offset": [122, 176],
        "controls": [
            {name: {"type": "image", "size": ["100%", "100%"], "texture": f"textures/ui/{tex}"}}
            for name, tex in (("default", "anomaly_close"), ("hover", "anomaly_close_hover"),
                              ("pressed", "anomaly_close_hover"))
        ],
    },
}

out = pathlib.Path(__file__).resolve().parent.parent / "resource_pack" / "ui" / "server_form.json"
out.write_text(json.dumps(ui, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
