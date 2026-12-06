# /// script
# requires-python = ">=3.11,<3.14"
# dependencies = [
#   "numpy",
#   "pillow",
#   "opencv-python-headless>=4.9,<5",  # 5.x dropped cv2.CascadeClassifier (the face detector)
#   "rembg[cpu]",
#   "transformers",
#   "torch",
# ]
#
# [[tool.uv.index]]
# name = "pytorch-cpu"
# url = "https://download.pytorch.org/whl/cpu"
# explicit = true
#
# [tool.uv.sources]
# torch = { index = "pytorch-cpu" }
# ///
"""Turn customer images into layered 2.5D portrait assets for the game.

    uv run tools/portraits/build_portraits.py            # build new/changed images
    uv run tools/portraits/build_portraits.py --force    # rebuild everything

Input:  art/customers/<archetype>/*.{jpg,png,webp}     (folder name = archetype)
        art/customers/overrides.json                  (optional manual head fixes)
Output: assets/customers/<id>/{body.webp, body_depth.png, head.webp, head_depth.png, preview.jpg, meta.json}
        assets/customers/manifest.json                (what the game loads)

Per image: cut the person out (rembg), estimate depth (Depth Anything V2), find the
head (OpenCV face detector, or a silhouette heuristic), split it into a body layer and
a head layer that rotates around a neck pivot in game. See docs/customer-portraits.md.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageOps

ROOT = Path(__file__).resolve().parents[2]
ARCHETYPES = ["baddie", "gamer", "researcher", "scalper", "villain", "miner"]
EXTS = {".jpg", ".jpeg", ".png", ".webp"}
DEPTH_WIDTH = 192  # depth maps only drive a ~48x96 vertex grid, so keep them small


def slug(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-") or "x"


class Models:
    def __init__(self, seg_model: str, depth_model: str):
        import cv2
        from rembg import new_session
        from transformers import pipeline

        print(f"loading segmentation ({seg_model}) and depth ({depth_model}) models...")
        self.cv2 = cv2
        self.seg = new_session(seg_model)
        self.depth = pipeline("depth-estimation", model=depth_model, device="cpu")
        self.face = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")

    def mask(self, img: Image.Image) -> np.ndarray:
        from rembg import remove

        m = remove(img, session=self.seg, only_mask=True)
        return np.asarray(m.convert("L"), dtype=np.float32) / 255.0

    def depth_map(self, img: Image.Image) -> np.ndarray:
        """Relative inverse depth, 0..1, near = 1."""
        d = self.depth(img)["depth"].convert("L").resize(img.size, Image.BILINEAR)
        return np.asarray(d, dtype=np.float32) / 255.0

    def faces(self, img: Image.Image) -> list[tuple[int, int, int, int]]:
        gray = self.cv2.cvtColor(np.asarray(img), self.cv2.COLOR_RGB2GRAY)
        side = max(24, int(min(img.size) * 0.04))
        found = self.face.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5, minSize=(side, side))
        return [tuple(int(v) for v in f) for f in found]


# ---------------------------------------------------------------- helpers

def largest_blob(cv2, m: np.ndarray) -> np.ndarray:
    n, labels, stats, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8), connectivity=8)
    if n <= 1:
        return m
    biggest = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    keep = (labels == biggest).astype(np.uint8)
    return cv2.dilate(keep, np.ones((9, 9), np.uint8)) > 0


def bleed(cv2, rgb: np.ndarray, a: np.ndarray) -> np.ndarray:
    """Fill transparent pixels with nearby opaque colour so edges never halo dark."""
    out = rgb.astype(np.float32)
    for sigma in (4, 16, 64):
        num = cv2.GaussianBlur(out * a[..., None], (0, 0), sigma)
        den = cv2.GaussianBlur(a, (0, 0), sigma)[..., None]
        fill = num / np.maximum(den, 1e-4)
        hole = (a < 0.02)[..., None] & (den > 1e-3)
        out = np.where(hole, fill, out)
        a = np.maximum(a, (den[..., 0] > 1e-3).astype(np.float32) * 0.03)  # filled pixels count next round
    return np.clip(out, 0, 255).astype(np.uint8)


def prep_depth(cv2, d: np.ndarray, m: np.ndarray, width: int) -> Image.Image:
    """Shrink, then extend the subject's depth outward past the silhouette so displaced
    triangles on the cut-out edge don't stretch, then smooth."""
    h = max(2, round(d.shape[0] * width / d.shape[1]))
    d = cv2.resize(d, (width, h), interpolation=cv2.INTER_AREA)
    m = cv2.resize(m.astype(np.uint8), (width, h), interpolation=cv2.INTER_NEAREST)
    d8 = np.clip(d * 255, 0, 255).astype(np.uint8)
    if m.any() and not m.all():
        d8 = cv2.inpaint(d8, (1 - m).astype(np.uint8), 6, cv2.INPAINT_TELEA)
    d8 = cv2.GaussianBlur(d8, (0, 0), 1.5)
    return Image.fromarray(d8, "L")


def rgba(rgb: np.ndarray, a: np.ndarray) -> Image.Image:
    return Image.fromarray(np.dstack([rgb, np.clip(a * 255, 0, 255).astype(np.uint8)]), "RGBA")


# ---------------------------------------------------------------- per image

def process(src: Path, archetype: str, models: Models, args, override: dict) -> dict | None:
    cv2 = models.cv2
    img = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
    img.thumbnail((args.work_size, args.work_size), Image.LANCZOS)
    W0, H0 = img.size

    alpha = models.mask(img)
    m = largest_blob(cv2, alpha > 0.5)
    if m.sum() < 0.01 * W0 * H0:
        print(f"  ! no person found in {src.name}, skipped")
        return None
    alpha = alpha * m

    # Crop tight to the person. If the silhouette runs off the bottom edge it's a
    # waist-up shot: the game floats those so the counter hides the cut.
    ys, xs = np.nonzero(m)
    pad = int(0.015 * H0)
    x0, x1 = max(0, xs.min() - pad), min(W0, xs.max() + pad + 1)
    y0, y1 = max(0, ys.min() - pad), min(H0, ys.max() + pad + 1)
    full_body = ys.max() < H0 - 3
    faces = models.faces(img)

    rgb = np.asarray(img)[y0:y1, x0:x1]
    alpha = alpha[y0:y1, x0:x1]
    m = m[y0:y1, x0:x1]
    depth = models.depth_map(img)[y0:y1, x0:x1]
    H, W = m.shape

    # Normalise depth over the whole figure once, so the head and body layers agree.
    lo, hi = np.percentile(depth[m], [2, 98])
    depth = np.clip((depth - lo) / max(hi - lo, 1e-3), 0, 1)

    # ---- find the head: pivot (neck), cut line, and horizontal window
    top = int(np.nonzero(m.any(axis=1))[0][0])
    faces = [(fx - x0, fy - y0, fw, fh) for fx, fy, fw, fh in faces
             if 0 <= fx + fw / 2 - x0 < W and 0 <= fy + fh / 2 - y0 < H and m[int(fy + fh / 2 - y0), int(fx + fw / 2 - x0)]]
    how = "heuristic"
    if "neck" in override:
        cx, cut = override["neck"][0] * W, override["neck"][1] * H
        half = 0.75 * (cut - top)
        how = "override"
    elif faces:
        fx, fy, fw, fh = max(faces, key=lambda f: f[2] * f[3])
        cx, cut, half = fx + fw / 2, fy + 1.15 * fh, 1.5 * fw
        how = "face"
    else:
        cut = top + (0.14 if full_body else 0.32) * (H - top)
        band = m[top:int(top + 0.6 * (cut - top)) + 1]
        bx = np.nonzero(band)[1]
        cx = float(bx.mean()) if bx.size else W / 2
        half = 0.75 * (cut - top)
    feather = max(4.0, 0.12 * (cut - top))
    pivot = (cx, cut + 0.3 * feather)

    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    in_x = np.clip((half - np.abs(xx - cx)) / feather + 0.5, 0, 1)
    head_w = in_x * np.clip((cut + feather - yy) / (2 * feather), 0, 1)        # soft fade across the cut
    head_hard = in_x * (yy < cut - feather)                                      # fully-head region
    head_a = alpha * head_w
    body_a = alpha * (1 - head_hard)  # body keeps the fade band, so the neck never gaps

    no_head = override.get("noHead", False) or (head_a > 0.05).sum() < 50

    # ---- scale everything to the output height
    s = args.height / H
    OW, OH = max(1, round(W * s)), args.height
    out = ROOT / "assets" / "customers" / f"{archetype}-{slug(src.stem)}"
    out.mkdir(parents=True, exist_ok=True)

    body_rgb = bleed(cv2, rgb, body_a if not no_head else alpha)
    rgba(body_rgb, body_a if not no_head else alpha).resize((OW, OH), Image.LANCZOS).save(out / "body.webp", quality=90)
    prep_depth(cv2, depth, m, DEPTH_WIDTH).save(out / "body_depth.png")

    meta = {
        "id": out.name,
        "archetype": override.get("archetype", archetype),
        "dir": out.name,
        "source": src.name,
        "fullBody": bool(full_body),
        "headFrom": how,
        "body": {"w": OW, "h": OH},
        "head": None,
        "pivot": None,
    }
    # Optional in-game card sizing for close-up shots that would otherwise be
    # scaled like a waist-up figure and read as a giant head.
    for key in ("height", "top"):
        if key in override:
            meta[key] = round(float(override[key]), 3)
    # Optional display name, so a portrait can carry its own customer name.
    if override.get("name"):
        meta["name"] = str(override["name"])

    if not no_head:
        hy, hx = np.nonzero(head_a > 0.01)
        hx0, hx1, hy0, hy1 = hx.min(), hx.max() + 1, hy.min(), hy.max() + 1
        h_alpha = head_a[hy0:hy1, hx0:hx1]
        h_rgb = bleed(cv2, rgb[hy0:hy1, hx0:hx1], h_alpha)
        hw, hh = max(1, round((hx1 - hx0) * s)), max(1, round((hy1 - hy0) * s))
        rgba(h_rgb, h_alpha).resize((hw, hh), Image.LANCZOS).save(out / "head.webp", quality=90)
        hm = (alpha[hy0:hy1, hx0:hx1] > 0.5) & (h_alpha > 0.05)
        prep_depth(cv2, depth[hy0:hy1, hx0:hx1], hm, max(16, round(DEPTH_WIDTH * (hx1 - hx0) / W))).save(out / "head_depth.png")
        meta["head"] = {"x": round(hx0 * s), "y": round(hy0 * s), "w": hw, "h": hh}
        meta["pivot"] = [round(pivot[0] * s, 1), round(pivot[1] * s, 1)]
    else:
        for f in ("head.webp", "head_depth.png"):
            (out / f).unlink(missing_ok=True)

    # ---- debug preview: checker + cut line (red), pivot (yellow), head box (green)
    prev = Image.new("RGB", (W, H), (60, 60, 70))
    chk = ((xx // 16 + yy // 16) % 2 == 0)
    prev.paste(Image.fromarray(np.where(chk[..., None], 90, 60).astype(np.uint8).repeat(3, 2)))
    prev.paste(Image.fromarray(rgb), mask=Image.fromarray((alpha * 255).astype(np.uint8)))
    dr = ImageDraw.Draw(prev)
    lw = max(2, W // 200)
    dr.line([(cx - half, cut), (cx + half, cut)], fill=(255, 40, 40), width=lw)
    if not no_head:
        dr.rectangle([hx0, hy0, hx1, hy1], outline=(40, 255, 80), width=lw)
        r = 3 * lw
        dr.ellipse([pivot[0] - r, pivot[1] - r, pivot[0] + r, pivot[1] + r], fill=(255, 220, 0))
    prev.thumbnail((512, 512))
    prev.save(out / "preview.jpg", quality=85)

    (out / "meta.json").write_text(json.dumps(meta, indent=2))
    return meta


# ---------------------------------------------------------------- main

def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--src", type=Path, default=ROOT / "art" / "customers")
    ap.add_argument("--height", type=int, default=1024, help="output body texture height in px")
    ap.add_argument("--work-size", type=int, default=1600, help="longest side while processing")
    ap.add_argument("--seg-model", default="birefnet-portrait", help="rembg model (u2net_human_seg is faster)")
    ap.add_argument("--depth-model", default="depth-anything/Depth-Anything-V2-Small-hf")
    ap.add_argument("--force", action="store_true", help="rebuild even if outputs are newer than the source")
    args = ap.parse_args()

    out_root = ROOT / "assets" / "customers"
    overrides_path = args.src / "overrides.json"
    overrides = json.loads(overrides_path.read_text()) if overrides_path.exists() else {}

    sources = sorted(p for p in args.src.rglob("*") if p.suffix.lower() in EXTS) if args.src.exists() else []
    if not sources:
        print(f"no images under {args.src}. Put them in {args.src}/<archetype>/")
        return 1

    models = None
    metas = []
    for src in sources:
        rel = src.relative_to(args.src)
        archetype = rel.parts[0] if len(rel.parts) > 1 else "baddie"
        if archetype not in ARCHETYPES:
            print(f"  ! {rel}: '{archetype}' is not one of {ARCHETYPES}; using it anyway")
        key = rel.as_posix()
        meta_file = out_root / f"{archetype}-{slug(src.stem)}" / "meta.json"
        stale = not meta_file.exists() or meta_file.stat().st_mtime < max(
            src.stat().st_mtime, overrides_path.stat().st_mtime if key in overrides else 0)
        if not stale and not args.force:
            metas.append(json.loads(meta_file.read_text()))
            continue
        models = models or Models(args.seg_model, args.depth_model)
        print(f"- {key}")
        meta = process(src, archetype, models, args, overrides.get(key, {}))
        if meta:
            print(f"  -> {meta['id']}  head from {meta['headFrom']}, {'full body' if meta['fullBody'] else 'waist-up'}")
            metas.append(meta)

    out_root.mkdir(parents=True, exist_ok=True)
    (out_root / "manifest.json").write_text(json.dumps({"version": 1, "customers": metas}, indent=2))
    print(f"\n{len(metas)} customers in {out_root.relative_to(ROOT)}/manifest.json. "
          "Check each preview.jpg: red line = head cut, yellow dot = neck pivot.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
