# Contourpress

A local studio for turning photographs and mathematical landscapes into **layered pen drawings at physical scale**. Inspect where the pen travels between strokes before committing paper and ink.

[Download the offline studio](https://github.com/OrchidRLan/contourpress/raw/refs/heads/main/dist/contourpress.zip) · [Inspect a sample SVG](examples/rift.svg)

Unzip and open `contourpress.html`, or open `index.html` in a clone. No account, server, fonts or runtime packages required.

![Rift study in Contourpress, three inks on A4](examples/preview.png)

## Plot your first plate

1. Choose **Rift**, **Dune** or **Orbit**, or open a local JPG, PNG or WebP. Try a well-lit portrait or a mountain ridge with clear tonal transitions.
2. Pick a paper size and ink set. Contours sets the number of luminance thresholds. Increasing contrast concentrates them in the midtones. Raise the minimum stroke length to filter out small fragments.
3. Toggle **Show travel** and **Shorten pen travel** to compare routes. The magenta dashed lines appear only in the preview. The color dots show the number of strokes on each layer.
4. Export the SVG. Check the physical dimensions and pen assignments in your plotter software. Plot one nonempty layer per pen. The width setting describes the intended nib and changes the preview stroke width. It cannot change your physical pen.

## What changes when sorting

The bundled [Rift](examples/rift.svg) example uses 32 thresholds, A4 landscape, 3 mm minimum stroke and the Coast palette. The figures below are Euclidean path lengths computed from the exported coordinates.

| Order | Strokes | Ink path | Pen-up travel within layers |
| --- | ---: | ---: | ---: |
| Threshold order | 81 | 14.08 m | 11.90 m |
| Nearest endpoint | 81 | 14.08 m | 1.27 m |

The greedy pass keeps the first stroke of each layer, chooses the nearer endpoint of the next stroke and can reverse its direction. It falls back to the original order when that gives a shorter route. The distance estimate excludes homing, pen changes and motion between layers. Controller reordering can change the result. Physical plotting and device-specific margins have not been tested.

## How it draws

Photos stay in the page and are sampled at 320 pixels along the long side. Transparent pixels are composited over white. A [marching squares](https://scikit-image.org/docs/stable/api/skimage.measure.html#skimage.measure.find_contours) implementation interpolates the crossings, disambiguates diagonal saddles with the bilinear determinant and stitches by grid edge ID. The three studies use generated scalar fields. Every stroke is a polyline in millimetres, inset by at least 12 mm on each side. The SVG contains layer groups and path data only.

Noisy inputs can produce many tiny loops. Use still images with a standard PNG, WebP, baseline or progressive JPEG header. Files are capped at 20 MiB, declared and decoded dimensions at 50 MP and output at 3,000 strokes or 180,000 vertices. Reduce contour count or raise the minimum length if you hit the output limit. For more advanced route processing see [vpype linesort](https://vpype.readthedocs.io/en/latest/reference.html#linesort).

## Reproduce

The studio runs from a local file in a modern browser. Development checks use Node.js 22+ and Python 3.9+. Playwright is optional and used only for browser tests.

```sh
node --test
python3 tools/build.py --check
npm install --no-save --ignore-scripts --no-audit --no-fund playwright@1.62.1
npx playwright install --only-shell chromium
node tools/check-browser.cjs
unzip dist/contourpress.zip -d .local
node tools/check-browser.cjs .local/contourpress.html
```

After editing the source, run `python3 tools/build.py` to rebuild the single-file edition. For cross-engine checks, install the Playwright Chromium, WebKit and Firefox browsers and set `ALL_ENGINES=1` when running the browser test. It blocks HTTP(S) requests, exercises file import and download, and checks widths from 320 to 1280 pixels.

## 中文速用

[下载离线版](https://github.com/OrchidRLan/contourpress/raw/refs/heads/main/dist/contourpress.zip)，解压后打开 `contourpress.html`。选择内置地形或本地图片，设置纸张、等值线数量、分色和最短笔画。勾选 Show travel 可检查抬笔路径，导出的 SVG 只包含实际落笔线条。上机前请核对纸张尺寸、换笔顺序和机器可绘范围。
