# Assets, sources and licences

Every asset was downloaded from its original source, checked, and converted with the scripts in `scripts/`. No model or texture URL is hot-linked at runtime; everything ships in `public/assets/`.

| Asset | Source | Licence | Notes |
|---|---|---|---|
| Earth day / night / clouds / bump & ocean mask (4k) | NASA Blue Marble & Black Marble, via the three.js examples repository | Public domain (NASA); repo MIT | `earth/*` |
| Regional high-resolution surface around Peshawar (≈1 km/px, lon 58–86°E, lat 22–46°N) | **Sentinel-2 cloudless 2016** by EOX IT Services GmbH, 99 WMTS tiles reprojected to equirectangular (`scripts/region.py`) | **CC BY 4.0 — attribution required** (already in the footer) | `earth/pak-detail-*.webp` |
| Regional terrain relief | AWS Terrain Tiles (Mapzen terrarium; SRTM, GMTED, ETOPO1) | Open data (attribution in footer) | `earth/pak-height.jpg` |
| Milky Way & distant galaxies | NASA Scientific Visualization Studio, *Deep Star Maps 2020* (4k, galactic) | Public domain (NASA) | tone-mapped from EXR, shown at about 5% brightness |
| Rosewood (gavel, sound block) | Poly Haven *dark_wood* (albedo, normal GL, roughness) | CC0 | `materials/wood-*` |
| Leather (book) | Poly Haven *brown_leather* | CC0 | `materials/leather-*` |
| Flag fabric weave | Poly Haven *rough_linen* normal map | CC0 | `materials/linen-normal-1k.jpg` |
| Studio lighting / reflections | Poly Haven HDRI *studio_small_09* (1k) | CC0 | `env/studio.hdr` |
| 18 national flags at official proportions | Wikimedia Commons SVGs (UK from hjnilsson/country-flags) | Public domain / ineligible for copyright | rasterised with resvg, `flags/ratios.json` holds each aspect ratio |
| MAARIF MUN logo & Maarif knot | The Secretariat's own site | Owned by the organisers | `brand/` |
| Committee seat flags | flag-icons (npm) | MIT | `flags-ui/` |
| Typefaces | Libre Caslon Display & Text, Instrument Sans (via Fontsource) | SIL OFL 1.1 | self-hosted |

## Modelled in code (no suitable licensed asset existed)

No CC0 or commercially usable judge's gavel or premium leather book model was available. Poly Haven, for example, has hammers and generic book sets, but no gavel and no single hero book. These objects are therefore modelled procedurally in Three.js, at real proportions, with the photographic PBR materials above:

- **Gavel and sound block:** lathe-turned profiles (beads, waist, chamfers), brass bands and ferrule, clear-coated rosewood.
- **Book:** rounded-edge boards, an elliptical rounded spine with four raised bands, a page block with real edge-line texture, an endpaper, a hinged cover and two flyleaves that physically bend as they turn. The blind-debossed frames, stitching and gold-foil title are converted to normal maps at load time, so they catch the light in relief.
- **Emblem:** the Maarif knot, extracted from the official MAARIF MUN logo (`public/assets/brand/`).

## Trade-offs

- The Pakistan detail patch covers the region the camera actually visits. A 21600×10800 global texture would be ~60 MB.
- Textures ship as WebP/JPEG (4:4:4 for data maps) rather than KTX2/Basis, because the encoder toolchain was unavailable in the build environment. Converting to KTX2 later would roughly halve GPU memory on phones.
- No country borders are drawn. The venue is marked with a small geodesic ring centred on Hayatabad, Peshawar (34.0151° N, 71.5249° E).
