import io
import os
import sys
import time
import av
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

BASE = r"D:\OWL\marketing\launch-campaign"
REC_DIR = os.path.join(BASE, "recordings")
EXP_DIR = os.path.join(BASE, "exports")
HTML_URI = "file:///D:/OWL/marketing/launch-campaign/motion-design/titles.html"
os.makedirs(EXP_DIR, exist_ok=True)

sys.path.insert(0, os.path.join(BASE, "sound-design"))
from build_soundscape import build_after_hours_soundscape, SR  # noqa: E402

FPS = 60
BG_COL = (247, 247, 245)
TEXT_COL = (32, 33, 31)
MUTED_COL = (119, 120, 115)
BORDER_COL = (224, 224, 218)
ACCENT_COL = (198, 106, 69)
SUCCESS_COL = (52, 122, 87)

FONT_SEMI = ImageFont.truetype(r"C:\Windows\Fonts\seguisb.ttf", 21)
FONT_MONO = ImageFont.truetype(r"C:\Windows\Fonts\consolab.ttf", 14)

# Pre-create rounded mask for 1728x972 (16:9) live stage window
STAGE_W, STAGE_H = 1728, 972
ROUND_MASK = Image.new("L", (STAGE_W, STAGE_H), 0)
ImageDraw.Draw(ROUND_MASK).rounded_rectangle((0, 0, STAGE_W, STAGE_H), radius=18, fill=255)


def wrap_live_stage(img: Image.Image, step_idx: int, step_prog: float, caption: str | None) -> Image.Image:
    """Place live 1080p60 UI footage into an animated SaaS motion-graphics stage with live progress tracker."""
    canvas = Image.new("RGB", (1920, 1080), BG_COL)
    draw = ImageDraw.Draw(canvas, "RGBA")

    # Top kinetic workflow progress bar
    labels = ["1. DELEGATE", "2. OMEGA", "3. TIRION", "4. VERIFY", "5. MORNING REPORT"]
    bar_x0, bar_y, bar_w = 96, 26, 1728
    draw.rounded_rectangle((bar_x0, bar_y + 18, bar_x0 + bar_w, bar_y + 22), radius=2, fill=BORDER_COL)
    total_frac = min(1.0, (step_idx + step_prog) / len(labels))
    draw.rounded_rectangle((bar_x0, bar_y + 18, bar_x0 + int(bar_w * total_frac), bar_y + 22), radius=2, fill=ACCENT_COL)

    seg_w = bar_w // len(labels)
    for i, lbl in enumerate(labels):
        lx = bar_x0 + i * seg_w
        col = SUCCESS_COL if i < step_idx else (ACCENT_COL if i == step_idx else MUTED_COL)
        draw.text((lx, bar_y - 4), lbl, font=FONT_MONO, fill=col)

    # Crisp 1728x972 (exact 16:9) live UI frame with subtle drop shadow
    scaled = img.resize((STAGE_W, STAGE_H), Image.Resampling.LANCZOS)
    sx, sy = 96, 72
    draw.rounded_rectangle((sx - 2, sy - 2, sx + STAGE_W + 2, sy + STAGE_H + 2), radius=20, outline=BORDER_COL, width=2)
    canvas.paste(scaled, (sx, sy), ROUND_MASK)

    if caption:
        bbox = draw.textbbox((0, 0), caption, font=FONT_SEMI)
        tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
        pad_x, pad_y = 26, 11
        x0 = (1920 - tw) // 2 - pad_x
        y0 = 1080 - 52 - th - pad_y
        draw.rounded_rectangle((x0, y0, x0 + tw + 2 * pad_x, y0 + th + 2 * pad_y), radius=22, fill=(24, 25, 23, 240))
        draw.text((x0 + pad_x, y0 + pad_y - 2), caption, font=FONT_SEMI, fill=(255, 255, 255, 255))

    return canvas


def open_output(path: str, width: int, height: int, v_bitrate: int, a_bitrate: int):
    c = av.open(path, mode="w", options={"movflags": "faststart"})
    vs = c.add_stream("libx264", rate=FPS)
    vs.width = width
    vs.height = height
    vs.pix_fmt = "yuv420p"
    vs.bit_rate = v_bitrate
    vs.gop_size = FPS
    vs.options = {"preset": "medium", "crf": "12"}
    aus = c.add_stream("aac", rate=SR)
    aus.layout = "stereo"
    aus.bit_rate = a_bitrate
    return c, vs, aus


def main():
    t0 = time.time()
    outputs = [
        open_output(os.path.join(EXP_DIR, "owl_launch_master.mp4"), 1920, 1080, 32_000_000, 192_000),
        open_output(os.path.join(EXP_DIR, "owl_launch_linkedin.mp4"), 1920, 1080, 24_000_000, 192_000),
        open_output(os.path.join(EXP_DIR, "owl_launch_x.mp4"), 1280, 720, 12_000_000, 160_000),
    ]
    pts_box = [0]
    last_img = [None]

    def push_frame(img_1080: Image.Image):
        img_720 = img_1080.resize((1280, 720), Image.Resampling.LANCZOS)
        vf_1080 = av.VideoFrame.from_image(img_1080)
        vf_1080.pts = pts_box[0]
        vf_720 = av.VideoFrame.from_image(img_720)
        vf_720.pts = pts_box[0]
        for idx, (c, vs, _) in enumerate(outputs):
            frame = vf_720 if idx == 2 else vf_1080
            for pkt in vs.encode(frame):
                c.mux(pkt)
        pts_box[0] += 1
        last_img[0] = img_1080

    def stream_clip(filename: str, step_idx: int, caption: str | None = None):
        c = av.open(os.path.join(REC_DIR, filename))
        frames = [f.to_image().convert("RGB") for f in c.decode(video=0)]
        c.close()
        total = max(1, len(frames) - 1)
        for i, img in enumerate(frames):
            push_frame(wrap_live_stage(img, step_idx, i / total, caption))

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
        page.goto(HTML_URI, wait_until="load")

        def render_seq(seq_id: str, n_frames: int):
            for i in range(n_frames):
                page.evaluate(f"window.renderSeq('{seq_id}', {i / FPS:.6f})")
                png = page.screenshot(type="png")
                push_frame(Image.open(io.BytesIO(png)).convert("RGB"))

        print("Streaming Seq 01 (Kinetic Hook, 4.5s)...")
        render_seq("seq-01", 270)
        print("Streaming Seq 02 (Kinetic OWL Identity + Orbital Pills, 3.8s)...")
        render_seq("seq-02", 228)
        print("Streaming Clip 01 (Live Delegation Stage, 3.72s)...")
        stream_clip("clip_01_delegation.mp4", 0, "One issue. An autonomous workflow.")
        print("Streaming Clip 02 (Live Workspace Stage — Omega, 2.92s)...")
        stream_clip("clip_02_workspace.mp4", 1, "Investigated by Omega.")
        print("Streaming Clip 03 (Live Task Details Stage, 2.75s)...")
        stream_clip("clip_03_diff.mp4", 2)
        print("Streaming Seq 05 (Kinetic Tirion Diff, 2.4s)...")
        render_seq("seq-05", 144)
        print("Streaming Seq 06 (Animated Docker + SonarQube Gauge, 4.0s)...")
        render_seq("seq-06", 240)
        print("Streaming Clip 04 (Live Verification Stage, 3.5s)...")
        stream_clip("clip_04_verification.mp4", 3, "Evidence recorded in Trust Ledger.")
        print("Streaming Clip 05 (Live Morning Report Stage, 3.0s)...")
        stream_clip("clip_05_morning_report.mp4", 4, "Morning Report ready for human review.")
        print("Streaming Seq 07 (Evidence Summary, 2.6s)...")
        render_seq("seq-07", 156)
        print("Streaming Seq 08 (Kinetic Brand Close, 4.6s)...")
        render_seq("seq-08", 276)

        if last_img[0] is not None:
            last_img[0].save(os.path.join(EXP_DIR, "owl_thumbnail.png"), format="PNG")
        browser.close()

    total_frames = pts_box[0]
    duration_s = total_frames / FPS
    print(f"Total streamed timeline: {total_frames} frames ({duration_s:.2f}s @ {FPS}fps)")
    audio_samples = build_after_hours_soundscape(duration_s)

    chunk = 1024
    for c, vs, aus in outputs:
        for pkt in vs.encode():
            c.mux(pkt)
        apts = 0
        for i in range(0, audio_samples.shape[1], chunk):
            seg = audio_samples[:, i : i + chunk]
            af = av.AudioFrame.from_ndarray(seg, format="fltp", layout="stereo")
            af.sample_rate = SR
            af.pts = apts
            apts += seg.shape[1]
            for pkt in aus.encode(af):
                c.mux(pkt)
        for pkt in aus.encode():
            c.mux(pkt)
        c.close()

    for fn in ["owl_launch_master.mp4", "owl_launch_linkedin.mp4", "owl_launch_x.mp4", "owl_thumbnail.png"]:
        pth = os.path.join(EXP_DIR, fn)
        print(f"Exported: {pth} ({os.path.getsize(pth)} bytes)")
    print(f"ASSEMBLE_COMPLETE in {time.time() - t0:.1f}s")


if __name__ == "__main__":
    main()
