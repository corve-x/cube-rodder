from playwright.sync_api import sync_playwright
import pathlib
root = pathlib.Path(__file__).resolve().parent.parent / 'public'
svg = (root / 'icon.svg').read_text()
with sync_playwright() as p:
    b = p.chromium.launch()
    for name, size, pad in [('icon-192.png', 192, 0), ('icon-512.png', 512, 0), ('icon-maskable-512.png', 512, 52), ('apple-touch-icon.png', 180, 0)]:
        page = b.new_page(viewport={'width': size, 'height': size})
        inner = size - 2 * pad
        body = svg.replace('rx="112"', 'rx="0"') if pad or name.startswith('apple') else svg
        page.set_content(f'<body style="margin:0;background:{"#16181b" if pad else "transparent"};padding:{pad}px">' + body.replace('<svg ', f'<svg width="{inner}" height="{inner}" style="display:block" ') + '</body>')
        page.screenshot(path=str(root / name), omit_background=not pad)
        page.close()
    b.close()
