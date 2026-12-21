import io
import os
import time
import av
from PIL import Image
from playwright.sync_api import sync_playwright

REC_DIR = r"D:\OWL\marketing\launch-campaign\recordings"
os.makedirs(REC_DIR, exist_ok=True)
FPS = 60

CURSOR_JS = """
(() => {
  if (document.getElementById('owl-rec-cursor')) return;
  const el = document.createElement('div');
  el.id = 'owl-rec-cursor';
  el.style.cssText = 'position:fixed;left:800px;top:500px;width:24px;height:24px;z-index:999999;pointer-events:none;transform:translate(-3px,-2px);transition:none;';
  el.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M4 2L19 11.5L11.5 13.5L8.5 21L4 2Z" fill="#20211F" stroke="#FFFFFF" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
  document.body.appendChild(el);
  window.__moveCursor = (x, y, scale=1) => {
    const c = document.getElementById('owl-rec-cursor');
    if (c) {
      c.style.left = x + 'px';
      c.style.top = y + 'px';
      c.style.transform = `translate(-3px,-2px) scale(${scale})`;
    }
  };
})();
"""


def ease_in_out(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return 4 * t * t * t if t < 0.5 else 1 - ((-2 * t + 2) ** 3) / 2


def open_clip(path: str):
    c = av.open(path, mode="w")
    vs = c.add_stream("libx264", rate=FPS)
    vs.width = 1920
    vs.height = 1080
    vs.pix_fmt = "yuv420p"
    vs.options = {"crf": "10", "preset": "fast"}
    return c, vs


def grab_frame(page, container, vstream, pts: int):
    png = page.screenshot(type="png")
    img = Image.open(io.BytesIO(png)).convert("RGB")
    if img.size != (1920, 1080):
        img = img.resize((1920, 1080), Image.Resampling.LANCZOS)
    vf = av.VideoFrame.from_image(img)
    vf.pts = pts
    for pkt in vstream.encode(vf):
        container.mux(pkt)


def close_clip(container, vstream):
    for pkt in vstream.encode():
        container.mux(pkt)
    container.close()


def animate_cursor(page, container, vstream, pts: int, x0: float, y0: float, x1: float, y1: float, frames: int) -> int:
    for i in range(frames):
        p = ease_in_out(i / max(1, frames - 1))
        cx = x0 + (x1 - x0) * p
        cy = y0 + (y1 - y0) * p
        page.evaluate(f"window.__moveCursor({cx:.2f}, {cy:.2f}, 1)")
        grab_frame(page, container, vstream, pts)
        pts += 1
    return pts


def main():
    t0 = time.time()
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        # 1600x900 @ 1.2x = exact 1920x1080 native 16:9 with crisp, large readable UI
        page = browser.new_page(viewport={"width": 1600, "height": 900}, device_scale_factor=1.2)
        page.goto("http://127.0.0.1:3000", wait_until="networkidle")
        page.wait_for_timeout(400)

        # Enter Demo Mode for clean zero-PII showcase
        page.get_by_role("button", name="Explore demo").click()
        page.wait_for_timeout(500)
        page.evaluate(CURSOR_JS)

        # --- CLIP 1: Live Delegation (Prompt typing + Assign to OWL) ---
        c1, v1 = open_clip(os.path.join(REC_DIR, "clip_01_delegation.mp4"))
        pts = 0
        textarea = page.locator("textarea").first
        tbox = textarea.bounding_box()
        assign_btn = page.get_by_role("button", name="Assign to OWL")
        bbox = assign_btn.bounding_box()

        tx, ty = tbox["x"] + 160, tbox["y"] + 36
        bx, by = bbox["x"] + bbox["width"] / 2, bbox["y"] + bbox["height"] / 2

        # Move cursor to textarea (40 frames)
        pts = animate_cursor(page, c1, v1, pts, 980, 620, tx, ty, 40)
        textarea.click()

        # Type prompt live (character by character across ~140 frames)
        prompt_text = "Investigate and fix failing discount test in billing.py"
        for idx in range(len(prompt_text)):
            textarea.fill(prompt_text[: idx + 1])
            for _ in range(2):
                grab_frame(page, c1, v1, pts)
                pts += 1

        # Move cursor to "Assign to OWL" (45 frames) and click pulse (15 frames)
        pts = animate_cursor(page, c1, v1, pts, tx, ty, bx, by, 45)
        page.evaluate(f"window.__moveCursor({bx:.2f}, {by:.2f}, 0.85)")
        for _ in range(8):
            grab_frame(page, c1, v1, pts)
            pts += 1
        page.evaluate(f"window.__moveCursor({bx:.2f}, {by:.2f}, 1)")
        for _ in range(20):
            grab_frame(page, c1, v1, pts)
            pts += 1
        close_clip(c1, v1)
        print(f"Clip 1 recorded ({pts} frames, {time.time() - t0:.1f}s)")

        # --- CLIP 2: Live Workspace (Steps & Click Full Details) ---
        page.get_by_role("button", name="Investigate and fix failing discount test in billing.py").click()
        page.wait_for_timeout(500)
        page.evaluate(CURSOR_JS)

        c2, v2 = open_clip(os.path.join(REC_DIR, "clip_02_workspace.mp4"))
        pts = 0
        details_btn = page.get_by_role("button", name="Full Details")
        dbox = details_btn.bounding_box()
        dx, dy = dbox["x"] + dbox["width"] / 2, dbox["y"] + dbox["height"] / 2

        # Pan cursor across Omega workflow steps -> Agent Activity -> Full Details
        pts = animate_cursor(page, c2, v2, pts, 380, 420, 760, 360, 90)
        pts = animate_cursor(page, c2, v2, pts, 760, 360, dx, dy, 75)
        page.evaluate(f"window.__moveCursor({dx:.2f}, {dy:.2f}, 0.85)")
        for _ in range(10):
            grab_frame(page, c2, v2, pts)
            pts += 1
        close_clip(c2, v2)
        print(f"Clip 2 recorded ({pts} frames, {time.time() - t0:.1f}s)")

        # --- CLIP 3: Task Details (Trust Ledger & Diff) ---
        details_btn.click()
        page.wait_for_timeout(400)
        page.evaluate(CURSOR_JS)

        c3, v3 = open_clip(os.path.join(REC_DIR, "clip_03_diff.mp4"))
        pts = 0
        ver_btn = page.get_by_role("button", name="Verification")
        vbox = ver_btn.bounding_box()
        vx, vy = vbox["x"] + vbox["width"] / 2, vbox["y"] + vbox["height"] / 2

        pts = animate_cursor(page, c3, v3, pts, 420, 340, 560, 370, 90)
        pts = animate_cursor(page, c3, v3, pts, 560, 370, vx, vy, 75)
        close_clip(c3, v3)
        print(f"Clip 3 recorded ({pts} frames, {time.time() - t0:.1f}s)")

        # --- CLIP 4: Live Verification Screen ---
        ver_btn.click()
        page.wait_for_timeout(400)
        page.evaluate(CURSOR_JS)

        c4, v4 = open_clip(os.path.join(REC_DIR, "clip_04_verification.mp4"))
        pts = 0
        pts = animate_cursor(page, c4, v4, pts, vx, vy, 450, 360, 75)
        pts = animate_cursor(page, c4, v4, pts, 450, 360, 1020, 360, 90)
        for _ in range(45):
            grab_frame(page, c4, v4, pts)
            pts += 1
        close_clip(c4, v4)
        print(f"Clip 4 recorded ({pts} frames, {time.time() - t0:.1f}s)")

        browser.close()
    print("LIVE_RECORDINGS_COMPLETE")


if __name__ == "__main__":
    main()

