import io
import os
import sys
import time
import av
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

BASE = r"D:\OWL\marketing\launch-campaign"
RAW_DIR = os.path.join(BASE, "raw-footage")
OUT_MP4 = os.path.join(BASE, "OWL_Launch_Final.mp4")
HTML_URI = "file:///D:/OWL/marketing/launch-campaign/motion-design/final_film_45s.html"

sys.path.insert(0, os.path.join(BASE, "sound-design"))
from final_sound_45s import build_final_sound_45s, SR  # noqa: E402

FPS = 60
BG_COL = (247, 247, 245)
BORDER_COL = (226, 226, 220)
ACCENT_COL = (198, 106, 69)
FONT_SEMI = ImageFont.truetype(r"C:\Windows\Fonts\seguisb.ttf", 21)

STAGE_W, STAGE_H = 1760, 990
MASK = Image.new("L", (STAGE_W, STAGE_H), 0)
ImageDraw.Draw(MASK).rounded_rectangle((0, 0, STAGE_W, STAGE_H), radius=16, fill=255)


def ease_in_out(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return 4 * t * t * t if t < 0.5 else 1 - ((-2 * t + 2) ** 3) / 2


def frame_ui(img: Image.Image, zoom: float = 1.0, fx: float = 0.5, fy: float = 0.5, caption: str | None = None) -> Image.Image:
    w, h = img.size
    if zoom > 1.001:
        cw, ch = w / zoom, h / zoom
        x0 = max(0.0, min(w - cw, fx * w - cw / 2.0))
        y0 = max(0.0, min(h - ch, fy * h - ch / 2.0))
        src = img.crop((x0, y0, x0 + cw, y0 + ch)).resize((STAGE_W, STAGE_H), Image.Resampling.LANCZOS)
    else:
        src = img.resize((STAGE_W, STAGE_H), Image.Resampling.LANCZOS)

    canvas = Image.new("RGB", (1920, 1080), BG_COL)
    draw = ImageDraw.Draw(canvas, "RGBA")
    sx, sy = 80, 45
    draw.rounded_rectangle((sx - 2, sy - 2, sx + STAGE_W + 2, sy + STAGE_H + 2), radius=18, outline=BORDER_COL, width=2)
    canvas.paste(src, (sx, sy), MASK)

    if caption:
        bbox = draw.textbbox((0, 0), caption, font=FONT_SEMI)
        tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
        px, py = 26, 11
        bx0 = (1920 - tw) // 2 - px
        by0 = 1080 - 38 - th - py
        draw.rounded_rectangle((bx0, by0, bx0 + tw + 2 * px, by0 + th + 2 * py), radius=22, fill=(24, 25, 23, 240))
        draw.text((bx0 + px, by0 + py - 2), caption, font=FONT_SEMI, fill=(255, 255, 255, 255))
    return canvas


def load_clip(filename: str) -> list[Image.Image]:
    c = av.open(os.path.join(RAW_DIR, filename))
    frames = [f.to_image().convert("RGB") for f in c.decode(video=0)]
    c.close()
    return frames


def main():
    t0 = time.time()
    c = av.open(OUT_MP4, mode="w", options={"movflags": "faststart"})
    vs = c.add_stream("libx264", rate=FPS)
    vs.width = 1920
    vs.height = 1080
    vs.pix_fmt = "yuv420p"
    vs.bit_rate = 30_000_000
    vs.gop_size = FPS
    vs.options = {"preset": "medium", "crf": "11"}
    aus = c.add_stream("aac", rate=SR)
    aus.layout = "stereo"
    aus.bit_rate = 192_000

    pts = [0]

    def push(img: Image.Image):
        vf = av.VideoFrame.from_image(img)
        vf.pts = pts[0]
        for pkt in vs.encode(vf):
            c.mux(pkt)
        pts[0] += 1

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
        page.goto(HTML_URI, wait_until="load")

        def render_title(tid: str, frames: int, kicker: str = "", l1: str = "", l2: str = ""):
            k_js = kicker.replace("'", "\\'")
            l1_js = l1.replace("'", "\\'")
            l2_js = l2.replace("'", "\\'")
            for i in range(frames):
                page.evaluate(f"window.renderTitle('{tid}', {i / FPS:.6f}, '{k_js}', '{l1_js}', '{l2_js}')")
                png = page.screenshot(type="png")
                push(Image.open(io.BytesIO(png)).convert("RGB"))

        # 00-04s (240f): Hook
        print("00-04s Hook...")
        render_title("b-hook", 240)

        # 04-09s (300f): Reveal (120f title + 180f genuine dashboard)
        print("04-09s Reveal...")
        render_title("b-reveal", 120)
        dash_clips = load_clip("shot_a_dashboard.mp4")
        dash_png = Image.open(os.path.join(RAW_DIR, "shot_a_dashboard.png")).convert("RGB")
        for i in range(180):
            img = dash_clips[i] if i < len(dash_clips) else dash_png
            z = 1.0 + 0.03 * ease_in_out(i / 179.0)
            push(frame_ui(img, zoom=z, fx=0.45, fy=0.62, caption="Task 45c07ec8 · sample-repo-film · VERIFIED / COMPLETED"))

        # 09-16s (420f): The Work (120f title + 300f genuine Omega Live Workspace)
        print("09-16s The Work (Omega)...")
        render_title("b-inter", 120, "ORCHESTRATION", "One workflow.", "Multiple coordinated steps.")
        ws_clips = load_clip("shot_b_c_live_workspace.mp4")
        ws_png = Image.open(os.path.join(RAW_DIR, "shot_b_c_live_workspace.png")).convert("RGB")
        for i in range(300):
            img = ws_clips[i] if i < len(ws_clips) else ws_png
            z = 1.0 + 0.14 * ease_in_out(max(0.0, (i - 150) / 149.0))
            push(frame_ui(img, zoom=z, fx=0.36, fy=0.45, caption="Omega workflow: planner → investigator → coding → testing → auditor"))

        # 16-24s (480f): The Change (120f title + 360f genuine Tirion Git Diff)
        print("16-24s The Change (Tirion)...")
        render_title("b-inter", 120, "EXECUTION · TIRION", "Investigates. Plans. Builds.", "Isolated change on branch owl/task-45c07ec8.")
        diff_clips = load_clip("shot_d_task_details_diff.mp4")
        diff_png = Image.open(os.path.join(RAW_DIR, "shot_d_task_details_diff.png")).convert("RGB")
        for i in range(360):
            img = diff_clips[i] if i < len(diff_clips) else diff_png
            z = 1.0 + 0.24 * ease_in_out(max(0.0, (i - 120) / 239.0))
            push(frame_ui(img, zoom=z, fx=0.42, fy=0.55, caption="Actual Git diff in billing.py · Checkpoints: 10"))

        # 24-32s (480f): The Trust (120f title + 360f approval evidence & Docker 4 passed)
        print("24-32s The Trust (Approval + Docker)...")
        render_title("b-inter", 120, "APPROVAL & SANDBOX", "Human-approved.", "Tested in isolation.")
        ver_png = Image.open(os.path.join(RAW_DIR, "shot_f_g_verification.png")).convert("RGB")
        for i in range(360):
            z = 1.05 + 0.35 * ease_in_out(i / 359.0)
            push(frame_ui(ver_png, zoom=z, fx=0.32, fy=0.28, caption="Docker sandbox (owl-sandbox:latest): 4 passed, 0 failed"))

        # 32-39s (420f): The Verification (120f title + 300f genuine SonarQube Quality Gate OK)
        print("32-39s The Verification (SonarQube)...")
        render_title("b-inter", 120, "INDEPENDENT VERIFICATION", "Quality Gate: PASSED.", "Fresh local SonarQube analysis on sample-repo-film.")
        ver_clips = load_clip("shot_f_g_verification.mp4")
        for i in range(300):
            img = ver_clips[i] if i < len(ver_clips) else ver_png
            z = 1.05 + 0.35 * ease_in_out(max(0.0, (i - 90) / 209.0))
            push(frame_ui(img, zoom=z, fx=0.68, fy=0.28, caption="Local SonarQube: Gate OK · 0 Bugs · 0 Vulnerabilities · 0 Smells"))

        # 39-45s (360f): The Finish (180f genuine Morning Report + 180f OWL Brand Close)
        print("39-45s The Finish (Morning Report + Brand Close)...")
        rep_clips = load_clip("shot_h_morning_report.mp4")
        for i in range(180):
            push(frame_ui(rep_clips[i], zoom=1.0 + 0.04 * ease_in_out(i / 179.0), fx=0.4, fy=0.35, caption="Morning Report · Task 45c07ec8 · Evidence ready for review"))
        render_title("b-finish", 180)

        browser.close()

    total_frames = pts[0]
    dur = total_frames / FPS
    print(f"Total frames: {total_frames} ({dur:.2f}s)")
    audio = build_final_sound_45s(dur)
    for pkt in vs.encode():
        c.mux(pkt)
    apts = 0
    for i in range(0, audio.shape[1], 1024):
        seg = audio[:, i : i + 1024]
        af = av.AudioFrame.from_ndarray(seg, format="fltp", layout="stereo")
        af.sample_rate = SR
        af.pts = apts
        apts += seg.shape[1]
        for pkt in aus.encode(af):
            c.mux(pkt)
    for pkt in aus.encode():
        c.mux(pkt)
    c.close()
    print(f"FINAL_EXPORT_OK: {OUT_MP4} ({os.path.getsize(OUT_MP4)} bytes) in {time.time() - t0:.1f}s")


if __name__ == "__main__":
    main()

