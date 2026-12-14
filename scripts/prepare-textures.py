"""Converts the raw downloaded source assets (see ASSETS.md) into web-optimised textures.
Run: OPENCV_IO_ENABLE_OPENEXR=1 python3 scripts/prepare-textures.py <raw_dir>"""
import os, sys, cv2, numpy as np
RAW = sys.argv[1]; OUT = os.path.join(os.path.dirname(__file__), "..", "public", "assets")
def rd(n, flag=cv2.IMREAD_COLOR): 
    im = cv2.imread(os.path.join(RAW, n), flag); assert im is not None, n; return im
def size(im, w): 
    h = int(round(im.shape[0] * w / im.shape[1])); return cv2.resize(im, (w, h), interpolation=cv2.INTER_AREA)
def jpg(p, im, q=86): cv2.imwrite(os.path.join(OUT, p), im, [cv2.IMWRITE_JPEG_QUALITY, q, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444])
def webp(p, im, q=84): cv2.imwrite(os.path.join(OUT, p), im, [cv2.IMWRITE_WEBP_QUALITY, q])

# Earth (NASA Blue Marble / Black Marble via three.js examples)
day = rd("earth_day_4096.jpg"); webp("earth/day-4k.webp", day, 88); webp("earth/day-2k.webp", size(day, 2048), 88)
night = rd("earth_night_4096.jpg"); webp("earth/night-4k.webp", night, 85); webp("earth/night-2k.webp", size(night, 2048), 85)
brc = rd("earth_bump_roughness_clouds_4096.jpg")  # BGR order: B=clouds, G=roughness, R=bump
clouds = brc[..., 0]; rough = brc[..., 1]; bump = brc[..., 2]
jpg("earth/clouds-4k.jpg", clouds, 88); jpg("earth/clouds-2k.jpg", size(clouds, 2048), 88)
# pack bump (R) + roughness (G) at 2k without chroma subsampling
br = np.dstack([np.zeros_like(bump), rough, bump]); jpg("earth/bump-rough-2k.jpg", size(br, 2048), 90)
# Pakistan region: Sentinel-2 cloudless 2016 (EOX, CC BY 4.0) + terrain (Mapzen/AWS Terrain Tiles)
s2 = rd("pak_s2.jpg"); webp("earth/pak-detail-hi.webp", s2, 84); webp("earth/pak-detail-lo.webp", size(s2, 1248), 84)
ht = rd("pak_height.png", cv2.IMREAD_GRAYSCALE); jpg("earth/pak-height.jpg", ht, 92)
# Deep star map (NASA SVS 4851, galactic coords) -> faint Milky Way background
exr = cv2.imread(os.path.join(RAW, "starmap_4k_gal.exr"), cv2.IMREAD_UNCHANGED)
if exr is not None:
    x = exr[..., :3].astype(np.float32); x = x / (1.0 + x)  # Reinhard
    x = np.power(np.clip(x, 0, 1), 1 / 2.2); im = (x * 255).astype(np.uint8)
    webp("env/milkyway-4k.webp", im, 80); webp("env/milkyway-2k.webp", size(im, 2048), 80)
else: print("EXR read failed")
# Poly Haven CC0 materials
for name, w in [("brown_leather", 2048), ("dark_wood", 2048)]:
    pre = "leather" if "leather" in name else "wood"
    for src, key in [("albedo" if pre == "leather" else "diff", "albedo"), ("nor_gl", "normal"), ("rough", "rough"), ("ao", "ao")]:
        if key == "ao" and pre == "wood": continue
        im = rd(f"{name}_{src}_2k.jpg")
        if key != "ao": jpg(f"materials/{pre}-{key}-2k.jpg", im, 82)
        jpg(f"materials/{pre}-{key}-1k.jpg", size(im, 1024), 82)
jpg("materials/linen-normal-1k.jpg", rd("rough_linen_nor_gl_1k.jpg"), 86)
print("done")
