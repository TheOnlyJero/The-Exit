"""Zips both packs into dist/anomaly.mcaddon."""
import pathlib
import zipfile

root = pathlib.Path(__file__).resolve().parent.parent
out = root / "dist" / "anomaly.mcaddon"
out.parent.mkdir(exist_ok=True)

with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for src, name in (("behavior_pack", "Anomaly_BP"), ("resource_pack", "Anomaly_RP")):
        for f in sorted((root / src).rglob("*")):
            if f.is_file():
                z.write(f, f"{name}/{f.relative_to(root / src).as_posix()}")
print(out)
