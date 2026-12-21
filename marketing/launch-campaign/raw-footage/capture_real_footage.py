import io
import os
import av
import httpx
from PIL import Image
from playwright.sync_api import sync_playwright

RAW_DIR = r"D:\OWL\marketing\launch-campaign\raw-footage"
os.makedirs(RAW_DIR, exist_ok=True)
FPS = 60
TASK_PROMPT_PREFIX = "Investigate and fix the failing unit test in billing.py"

CURSOR_JS = """
(() => {
  if (document.getElementById('owl-rec-cursor')) return;
  const el = document.createElement('div');
  el.id = 'owl-rec-cursor';
  el.style.cssText = 'position:fixed;left:800px;top:400px;width:24px;height:24px;z-index:999999;pointer-events:none;transform:translate(-3px,-2px);';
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


def record_pan(page, filename: str, x0: float, y0: float, x1: float, y1: float, frames: int = 180):
    c = av.open(os.path.join(RAW_DIR, filename), mode="w")
    vs = c.add_stream("libx264", rate=FPS)
    vs.width = 1920
    vs.height = 1080
    vs.pix_fmt = "yuv420p"
    vs.options = {"crf": "10", "preset": "fast"}
    for i in range(frames):
        p = ease_in_out(i / max(1, frames - 1))
        cx = x0 + (x1 - x0) * p
        cy = y0 + (y1 - y0) * p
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


def main():
    # Obtain real JWT token from FastAPI backend
    with httpx.Client(timeout=15.0) as client:
        r = client.post("http://127.0.0.1:8000/api/v1/auth/login", json={
            "email": "studio@owl.local",
            "password": "OwlStudioPassword123!",
        })
        r.raise_for_status()
        token = r.json()["access_token"]

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 1600, "height": 900}, device_scale_factor=1.2)
        page.goto("http://127.0.0.1:3000", wait_until="networkidle")
        # Inject real auth token into localStorage (matching frontend getStoredToken())
        page.evaluate(f"window.localStorage.setItem('owl_token', '{token}')")
        page.reload(wait_until="networkidle")
        page.wait_for_timeout(800)
        page.evaluate(CURSOR_JS)

        # Shot A: Real OWL Dashboard
        page.screenshot(path=os.path.join(RAW_DIR, "shot_a_dashboard.png"))
        record_pan(page, "shot_a_dashboard.mp4", 600, 320, 960, 560, 150)

        # Open real task 45c07ec8
        page.get_by_text(TASK_PROMPT_PREFIX).first.click()
        page.wait_for_timeout(700)
        page.evaluate(CURSOR_JS)

        # Shot B/C: Real Live Workspace (Omega + Trust Ledger)
        page.screenshot(path=os.path.join(RAW_DIR, "shot_b_c_live_workspace.png"))
        record_pan(page, "shot_b_c_live_workspace.mp4", 360, 400, 820, 360, 180)

        # Shot D: Full Details (Tirion Diff + Checkpoints + Approvals)
        full_btn = page.get_by_role("button", name="Full Details")
        if full_btn.count() > 0:
            full_btn.first.click()
            page.wait_for_timeout(600)
            page.evaluate(CURSOR_JS)
        page.screenshot(path=os.path.join(RAW_DIR, "shot_d_task_details_diff.png"))
        record_pan(page, "shot_d_task_details_diff.mp4", 440, 340, 760, 480, 180)

        # Shot F/G: Verification (Docker pytest + Local SonarQube)
        page.get_by_role("button", name="Verification").click()
        page.wait_for_timeout(600)
        page.evaluate(CURSOR_JS)
        page.screenshot(path=os.path.join(RAW_DIR, "shot_f_g_verification.png"))
        record_pan(page, "shot_f_g_verification.mp4", 420, 350, 1020, 350, 180)

        # Shot H: Real Morning Report
        page.get_by_role("button", name="Reports").click()
        page.wait_for_timeout(600)
        page.evaluate(CURSOR_JS)
        page.screenshot(path=os.path.join(RAW_DIR, "shot_h_morning_report.png"))
        record_pan(page, "shot_h_morning_report.mp4", 480, 300, 880, 480, 180)

        browser.close()
    print("REAL_FOOTAGE_CAPTURED_OK")


if __name__ == "__main__":
    main()

