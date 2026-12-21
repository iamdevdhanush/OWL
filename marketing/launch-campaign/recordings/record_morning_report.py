import io
import os
import av
from PIL import Image
from playwright.sync_api import sync_playwright

REC_DIR = r"D:\OWL\marketing\launch-campaign\recordings"
FPS = 60

CURSOR_JS = """
(() => {
  if (document.getElementById('owl-rec-cursor')) return;
  const el = document.createElement('div');
  el.id = 'owl-rec-cursor';
  el.style.cssText = 'position:fixed;left:800px;top:200px;width:24px;height:24px;z-index:999999;pointer-events:none;transform:translate(-3px,-2px);';
  el.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M4 2L19 11.5L11.5 13.5L8.5 21L4 2Z" fill="#20211F" stroke="#FFFFFF" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
  document.body.appendChild(el);
  window.__moveCursor = (x, y) => {
    const c = document.getElementById('owl-rec-cursor');
    if (c) { c.style.left = x + 'px'; c.style.top = y + 'px'; }
  };
})();
"""


def ease_in_out(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return 4 * t * t * t if t < 0.5 else 1 - ((-2 * t + 2) ** 3) / 2


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 1600, "height": 900}, device_scale_factor=1.2)
        page.goto("http://127.0.0.1:3000", wait_until="networkidle")
        page.wait_for_timeout(400)
        page.get_by_role("button", name="Explore demo").click()
        page.wait_for_timeout(400)
        page.get_by_role("button", name="Investigate and fix failing discount test in billing.py").click()
        page.wait_for_timeout(400)
        page.get_by_role("button", name="Reports").click()
        page.wait_for_timeout(500)
        page.evaluate(CURSOR_JS)

        c = av.open(os.path.join(REC_DIR, "clip_05_morning_report.mp4"), mode="w")
        vs = c.add_stream("libx264", rate=FPS)
        vs.width = 1920
        vs.height = 1080
        vs.pix_fmt = "yuv420p"
        vs.options = {"crf": "10", "preset": "fast"}

        for i in range(180):
            p_val = ease_in_out(i / 179.0)
            cx = 520 + (860 - 520) * p_val
            cy = 240 + (420 - 240) * p_val
            page.evaluate(f"window.__moveCursor({cx:.2f}, {cy:.2f})")
            png = page.screenshot(type="png")
            img = Image.open(io.BytesIO(png)).convert("RGB")
            if img.size != (1920, 1080):
                img = img.resize((1920, 1080), Image.Resampling.LANCZOS)
            vf = av.VideoFrame.from_image(img)
            vf.pts = i
            for pkt in vs.encode(vf):
                c.mux(pkt)

        for pkt in vs.encode():
            c.mux(pkt)
        c.close()
        browser.close()
    print("MORNING_REPORT_CLIP_OK")


if __name__ == "__main__":
    main()

