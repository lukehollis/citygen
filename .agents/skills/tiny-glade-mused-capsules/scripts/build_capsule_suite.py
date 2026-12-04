#!/usr/bin/env python3
"""Build a complete Mused 16:9 capsule, 1:1 icon, OG card, rollover GIF/WebP/MP4,
and 160px light/dark squint-test suite from rendered source plates.

Usage:
  uv run --with pillow --with imageio-ffmpeg python \
    .agents/skills/tiny-glade-mused-capsules/scripts/build_capsule_suite.py \
    --slug rome \
    --hero path/to/hero.jpg \
    --titled path/to/hero_titled.jpg \
    --variant-b path/to/arena.jpg \
    --variant-c path/to/twilight.jpg \
    --icon path/to/icon_1x1.jpg \
    --docs-out docs/capsules \
    --public-out public/capsules \
    --sheet-out scratch/capsule_squint_test.png
"""

import argparse
import subprocess
import tempfile
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
import imageio_ffmpeg


def crop_aspect(im: Image.Image, target_ratio: float) -> Image.Image:
    w, h = im.size
    cur = w / h
    if cur > target_ratio:
        nw = int(round(h * target_ratio))
        left = (w - nw) // 2
        return im.crop((left, 0, left + nw, h))
    nh = int(round(w / target_ratio))
    top = (h - nh) // 2
    return im.crop((0, top, w, top + nh))


def smoothstep(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return t * t * (3.0 - 2.0 * t)


def ken_burns_crop(
    im: Image.Image,
    target_w: int,
    target_h: int,
    progress: float,
    focus: tuple[float, float] = (0.48, 0.45),
) -> Image.Image:
    zoom = 1.0 + 0.045 * smoothstep(progress)
    sw, sh = im.size
    cw = sw / zoom
    ch = sh / zoom
    fx, fy = focus
    cx = sw * (0.5 + (fx - 0.5) * 0.45 * progress)
    cy = sh * (0.5 + (fy - 0.5) * 0.45 * progress)
    x0 = max(0.0, min(sw - cw, cx - cw / 2.0))
    y0 = max(0.0, min(sh - ch, cy - ch / 2.0))
    return im.crop((x0, y0, x0 + cw, y0 + ch)).resize((target_w, target_h), Image.Resampling.LANCZOS)


def export_static_variant(src: Path, stem: str, docs_out: Path, pub_out: Path | None, pub_stem: str | None) -> Image.Image:
    im = crop_aspect(Image.open(src).convert("RGB"), 16 / 9)
    im.resize((1920, 1080), Image.Resampling.LANCZOS).filter(
        ImageFilter.UnsharpMask(radius=0.9, percent=40, threshold=2)
    ).save(docs_out / f"{stem}_1920x1080.png", format="PNG", optimize=True)

    hd_jpg = im.resize((1600, 900), Image.Resampling.LANCZOS).filter(
        ImageFilter.UnsharpMask(radius=0.7, percent=35, threshold=2)
    )
    hd_jpg.save(docs_out / f"{stem}_1600x900.jpg", format="JPEG", quality=92, optimize=True, progressive=True)

    card_jpg = im.resize((800, 450), Image.Resampling.LANCZOS).filter(
        ImageFilter.UnsharpMask(radius=0.6, percent=30, threshold=2)
    )
    card_jpg.save(docs_out / f"{stem}_800x450.jpg", format="JPEG", quality=90, optimize=True, progressive=True)

    if pub_out is not None and pub_stem is not None:
        card_jpg.save(pub_out / f"{pub_stem}.jpg", format="JPEG", quality=90, optimize=True, progressive=True)
        hd_jpg.save(pub_out / f"{pub_stem}-hd.jpg", format="JPEG", quality=90, optimize=True, progressive=True)
    return im


def build_rollover_media(
    slide_paths: list[Path],
    slug: str,
    docs_out: Path,
    pub_out: Path,
    w: int,
    h: int,
    max_colors: int,
    fps_mp4: int,
) -> None:
    tag = f"{w}x{h}"
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    slides_16_9 = [crop_aspect(Image.open(p).convert("RGB"), 16 / 9) for p in slide_paths]
    slides_sized = [im.resize((w, h), Image.Resampling.LANCZOS) for im in slides_16_9]

    # 1) Lean 12-frame variable-delay crossfade GIF + animated WebP (crisp 1.4s holds + 3x80ms dissolves)
    frames: list[Image.Image] = []
    durations: list[int] = []
    n = len(slides_sized)
    for i in range(n):
        nxt = (i + 1) % n
        frames.append(slides_sized[i])
        durations.append(1400)
        for s in range(1, 4):
            frames.append(Image.blend(slides_sized[i], slides_sized[nxt], smoothstep(s / 4.0)))
            durations.append(80)

    webp_docs = docs_out / f"{slug}_capsule_rollover_{tag}.webp"
    frames[0].save(
        webp_docs,
        save_all=True,
        append_images=frames[1:],
        duration=durations,
        loop=0,
        quality=84,
        method=4,
    )
    (pub_out / f"{slug}-capsule-rollover-{tag}.webp").write_bytes(webp_docs.read_bytes())

    with tempfile.TemporaryDirectory() as tmp_str:
        tmp = Path(tmp_str)
        lines: list[str] = []
        for idx, (fr, dur_ms) in enumerate(zip(frames, durations)):
            fp = tmp / f"f_{idx:03d}.png"
            fr.save(fp)
            lines.append(f"file '{fp.as_posix()}'")
            lines.append(f"duration {dur_ms / 1000.0:.4f}")
        lines.append(f"file '{(tmp / f'f_{len(frames) - 1:03d}.png').as_posix()}'")
        cfile = tmp / "frames.txt"
        cfile.write_text("\n".join(lines) + "\n")

        pal = tmp / "palette.png"
        gif_docs = docs_out / f"{slug}_capsule_rollover_{tag}.gif"
        subprocess.run(
            [
                ffmpeg, "-y", "-f", "concat", "-safe", "0", "-i", str(cfile),
                "-vf", f"palettegen=max_colors={max_colors}:stats_mode=full",
                str(pal),
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        subprocess.run(
            [
                ffmpeg, "-y", "-f", "concat", "-safe", "0", "-i", str(cfile), "-i", str(pal),
                "-lavfi", "paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle",
                "-loop", "0",
                str(gif_docs),
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        (pub_out / f"{slug}-capsule-rollover-{tag}.gif").write_bytes(gif_docs.read_bytes())

        # 2) Silky Ken Burns MP4 preview loop
        kb_dir = tmp / "kb"
        kb_dir.mkdir()
        hold_f = int(round(1.65 * fps_mp4))
        fade_f = int(round(0.35 * fps_mp4))
        seg_f = hold_f + fade_f
        k_idx = 0
        for s in range(n):
            nxt = (s + 1) % n
            for f in range(hold_f):
                fr = ken_burns_crop(slides_16_9[s], w, h, f / max(1, seg_f - 1))
                fr.save(kb_dir / f"kb_{k_idx:04d}.png")
                k_idx += 1
            for f in range(fade_f):
                alpha = smoothstep((f + 1) / (fade_f + 1))
                fr_a = ken_burns_crop(slides_16_9[s], w, h, (hold_f + f) / max(1, seg_f - 1))
                fr_b = ken_burns_crop(slides_16_9[nxt], w, h, (f / max(1, fade_f)) * 0.12)
                Image.blend(fr_a, fr_b, alpha).save(kb_dir / f"kb_{k_idx:04d}.png")
                k_idx += 1

        mp4_docs = docs_out / f"{slug}_capsule_rollover_{tag}.mp4"
        subprocess.run(
            [
                ffmpeg, "-y", "-framerate", str(fps_mp4), "-i", str(kb_dir / "kb_%04d.png"),
                "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "23",
                "-movflags", "+faststart",
                str(mp4_docs),
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        (pub_out / f"{slug}-capsule-rollover-{tag}.mp4").write_bytes(mp4_docs.read_bytes())

    print(
        f"Rollover {tag}: GIF={gif_docs.stat().st_size/1024:.1f} KB | "
        f"WebP={webp_docs.stat().st_size/1024:.1f} KB | MP4={mp4_docs.stat().st_size/1024:.1f} KB"
    )


def main() -> None:
    parser = argparse.ArgumentParser(description="Build Mused capsule, icon, OG, and rollover media suite.")
    parser.add_argument("--slug", required=True)
    parser.add_argument("--hero", required=True, type=Path)
    parser.add_argument("--titled", required=True, type=Path)
    parser.add_argument("--variant-b", required=True, type=Path)
    parser.add_argument("--variant-c", required=True, type=Path)
    parser.add_argument("--icon", required=True, type=Path)
    parser.add_argument("--docs-out", required=True, type=Path)
    parser.add_argument("--public-out", required=True, type=Path)
    parser.add_argument("--sheet-out", required=True, type=Path)
    args = parser.parse_args()

    args.docs_out.mkdir(parents=True, exist_ok=True)
    args.public_out.mkdir(parents=True, exist_ok=True)
    args.sheet_out.parent.mkdir(parents=True, exist_ok=True)

    im_a = export_static_variant(args.hero, f"{args.slug}_capsule_hero", args.docs_out, args.public_out, f"{args.slug}-capsule-hero")
    im_b = export_static_variant(args.variant_b, f"{args.slug}_capsule_variant_b", args.docs_out, args.public_out, f"{args.slug}-capsule-variant-b")
    im_c = export_static_variant(args.variant_c, f"{args.slug}_capsule_variant_c", args.docs_out, args.public_out, f"{args.slug}-capsule-variant-c")
    export_static_variant(args.titled, f"{args.slug}_capsule_hero_titled", args.docs_out, args.public_out, f"{args.slug}-capsule-hero-titled")

    # 1200x630 OpenGraph / Twitter Card from titled lockup
    og = crop_aspect(Image.open(args.titled).convert("RGB"), 1200 / 630).resize(
        (1200, 630), Image.Resampling.LANCZOS
    ).filter(ImageFilter.UnsharpMask(radius=0.7, percent=35, threshold=2))
    og.save(args.docs_out / f"{args.slug}_og_1200x630.jpg", format="JPEG", quality=90, optimize=True, progressive=True)
    og.save(args.public_out / f"{args.slug}-og-1200x630.jpg", format="JPEG", quality=90, optimize=True, progressive=True)

    # 1:1 Icons + multi-size favicon.ico
    icon_sq = crop_aspect(Image.open(args.icon).convert("RGB"), 1.0)
    for sz in (1024, 512):
        ic = icon_sq.resize((sz, sz), Image.Resampling.LANCZOS).filter(
            ImageFilter.UnsharpMask(radius=0.7, percent=35, threshold=2)
        )
        ic.save(args.docs_out / f"{args.slug}_icon_{sz}x{sz}.png", format="PNG", optimize=True)
        ic.save(args.public_out / f"{args.slug}-icon-{sz}x{sz}.png", format="PNG", optimize=True)
    icon_sq.resize((192, 192), Image.Resampling.LANCZOS).save(
        args.public_out / f"{args.slug}-icon-192x192.png", format="PNG", optimize=True
    )
    icon_sq.resize((180, 180), Image.Resampling.LANCZOS).save(
        args.public_out / f"{args.slug}-apple-icon-180x180.png", format="PNG", optimize=True
    )
    ico_path = args.docs_out / f"{args.slug}_favicon.ico"
    icon_sq.resize((64, 64), Image.Resampling.LANCZOS).save(
        ico_path, format="ICO", sizes=[(16, 16), (32, 32), (48, 48), (64, 64)]
    )
    (args.public_out / f"{args.slug}-favicon.ico").write_bytes(ico_path.read_bytes())

    # Rollover GIF / WebP / MP4 loops
    slides = [args.hero, args.variant_b, args.variant_c]
    build_rollover_media(slides, args.slug, args.docs_out, args.public_out, 640, 360, max_colors=160, fps_mp4=12)
    build_rollover_media(slides, args.slug, args.docs_out, args.public_out, 800, 450, max_colors=192, fps_mp4=15)

    # 160px mobile squint-test + 360px light/dark card contact sheet
    w_s, h_s = 1240, 820
    sheet = Image.new("RGB", (w_s, h_s), (247, 245, 240))
    ImageDraw.Draw(sheet).rectangle((0, h_s // 2, w_s, h_s), fill=(20, 18, 16))
    for y0 in (20, h_s // 2 + 20):
        for i, im in enumerate((im_a, im_b, im_c)):
            sheet.paste(im.resize((360, 202), Image.Resampling.LANCZOS), (40 + i * 390, y0))
            sheet.paste(im.resize((160, 90), Image.Resampling.LANCZOS), (140 + i * 390, y0 + 224))
    sheet.save(args.sheet_out)
    print(f"Saved squint-test sheet: {args.sheet_out}")


if __name__ == "__main__":
    main()
