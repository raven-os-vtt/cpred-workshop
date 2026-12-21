#!/usr/bin/env python3
"""Build "V13 Upgrade Package.zip" from the V13 patch kit.

Runs in Claude's workspace (not on Kieran's PC). Steps:
  1. Stage the whole kit folder CPRED/0_Workshop/V13_Patch_Kit (every file, incl. _build/)
     and "CPRED/0_Workshop/V13 Upgrade Guide.pdf".
  2. python3 -I build_package.py <staged kit dir> <staged guide pdf> <output zip>
  3. Commit the zip to CPRED/0_Workshop/V13 Upgrade Package.zip.

Package layout (top folder "V13 Upgrade Package/"):
  START HERE.txt         <- kit/_build/START HERE.txt
  Technical notes.md     <- kit/README.md
  V13 Upgrade Guide.pdf  <- the guide PDF (exported from the claude.ai guide doc)
  modules/<id>/...       <- every kit folder that has a module.json
  trial-on-pc/, upgrade-scripts/  <- copied as-is

Checks (build stops on any failure): every module.json parses, its id matches the folder,
has a version, and has no manifest/download URL (so Foundry can't "update" a patch back
to the V12 original); every .js/.mjs passes `node --check` (upgrade scripts are checked as
async macro bodies); .bat files keep CRLF line endings; the guide PDF starts with %PDF.
"""
import json, os, shutil, subprocess, sys, tempfile, zipfile
from datetime import datetime

TOP = "V13 Upgrade Package"
PLAIN_DIRS = ["trial-on-pc", "upgrade-scripts"]
SKIP = {"README.md", "_build"}


def fail(msg):
    print("BUILD FAILED:", msg)
    sys.exit(1)


def node_check(path, macro=False):
    with tempfile.TemporaryDirectory() as td:
        src = open(path, encoding="utf-8").read()
        tmp = os.path.join(td, "check.mjs")
        if macro:
            src = "export default async function macro(){\n" + src + "\n}\n"
        open(tmp, "w", encoding="utf-8").write(src)
        r = subprocess.run(["node", "--check", tmp], capture_output=True, text=True)
        if r.returncode != 0:
            # Classic (non-module) scripts: retry as a plain script.
            tmp2 = os.path.join(td, "check.cjs")
            open(tmp2, "w", encoding="utf-8").write(src if not macro else "(async()=>{\n" + open(path, encoding="utf-8").read() + "\n})();\n")
            r2 = subprocess.run(["node", "--check", tmp2], capture_output=True, text=True)
            if r2.returncode != 0:
                fail(f"syntax error in {path}:\n{r.stderr or r2.stderr}")


def main(kit, guide, out):
    if shutil.which("node") is None:
        fail("node is not installed in the workspace")
    for need in [os.path.join(kit, "README.md"), os.path.join(kit, "_build", "START HERE.txt"), guide]:
        if not os.path.isfile(need):
            fail(f"missing {need}")
    if open(guide, "rb").read(4) != b"%PDF":
        fail("guide is not a PDF")

    entries = []  # (archive name, source path)
    entries.append((f"{TOP}/START HERE.txt", os.path.join(kit, "_build", "START HERE.txt")))
    entries.append((f"{TOP}/Technical notes.md", os.path.join(kit, "README.md")))
    entries.append((f"{TOP}/V13 Upgrade Guide.pdf", guide))

    modules = []
    for name in sorted(os.listdir(kit)):
        full = os.path.join(kit, name)
        if name in SKIP or not os.path.isdir(full):
            continue
        if name in PLAIN_DIRS:
            prefix = f"{TOP}/{name}"
        elif os.path.isfile(os.path.join(full, "module.json")):
            m = json.load(open(os.path.join(full, "module.json"), encoding="utf-8"))
            if m.get("id") != name:
                fail(f"{name}/module.json id is {m.get('id')!r}")
            if not m.get("version"):
                fail(f"{name}/module.json has no version")
            if m.get("manifest") or m.get("download"):
                fail(f"{name}/module.json has a manifest/download URL")
            modules.append((name, m["version"], (m.get("compatibility") or {}).get("maximum", "-")))
            prefix = f"{TOP}/modules/{name}"
        else:
            fail(f"unknown folder in kit: {name}")
        for root, _, files in os.walk(full):
            for f in sorted(files):
                src = os.path.join(root, f)
                rel = os.path.relpath(src, full).replace(os.sep, "/")
                if f.endswith((".js", ".mjs")):
                    node_check(src, macro=(name == "upgrade-scripts"))
                if f.endswith(".bat") and b"\r\n" not in open(src, "rb").read():
                    fail(f"{src} lost its CRLF line endings")
                entries.append((f"{prefix}/{rel}", src))

    stamp = datetime.now().timetuple()[:6]
    tmp_out = out + ".tmp"
    with zipfile.ZipFile(tmp_out, "w", zipfile.ZIP_DEFLATED) as z:
        dirs = set()
        for arc, _ in entries:
            parts = arc.split("/")[:-1]
            for i in range(1, len(parts) + 1):
                dirs.add("/".join(parts[:i]) + "/")
        for d in sorted(dirs):
            z.writestr(zipfile.ZipInfo(d, stamp), "")
        for arc, src in sorted(entries):
            zi = zipfile.ZipInfo(arc, stamp)
            zi.compress_type = zipfile.ZIP_DEFLATED
            z.writestr(zi, open(src, "rb").read())
    with zipfile.ZipFile(tmp_out) as z:
        bad = z.testzip()
        if bad:
            fail(f"zip test failed at {bad}")
        count = len([n for n in z.namelist() if not n.endswith("/")])
    os.replace(tmp_out, out)

    print(f"Built {out}: {count} files, {os.path.getsize(out):,} bytes")
    print("Modules:")
    for n, v, mx in modules:
        print(f"  {n:42} {v:22} max {mx}")


if __name__ == "__main__":
    if len(sys.argv) != 4:
        print(__doc__)
        sys.exit(2)
    main(*sys.argv[1:])
