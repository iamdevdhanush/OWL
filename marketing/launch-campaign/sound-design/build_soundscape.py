import numpy as np
from scipy.signal import butter, lfilter

SR = 44100


def lowpass(sig: np.ndarray, cutoff: float, order: int = 2) -> np.ndarray:
    b, a = butter(order, cutoff / (0.5 * SR), btype="low")
    return lfilter(b, a, sig)


def bandpass(sig: np.ndarray, lo: float, hi: float, order: int = 2) -> np.ndarray:
    b, a = butter(order, [lo / (0.5 * SR), hi / (0.5 * SR)], btype="band")
    return lfilter(b, a, sig)


def add_keystroke(L: np.ndarray, R: np.ndarray, t_sec: float, seed: int):
    rng = np.random.default_rng(seed)
    s0 = int(t_sec * SR)
    s1 = min(len(L), s0 + int(0.025 * SR))
    if s1 <= s0:
        return
    lt = np.arange(s1 - s0) / SR
    sig = bandpass(rng.normal(0.0, 1.0, s1 - s0), 1600.0, 4800.0) * np.exp(-lt * 160.0) * 0.08
    L[s0:s1] += sig * 0.9
    R[s0:s1] += sig * 1.0


def add_ui_click(L: np.ndarray, R: np.ndarray, t_sec: float):
    s0 = int(t_sec * SR)
    s1 = min(len(L), s0 + int(0.035 * SR))
    if s1 <= s0:
        return
    lt = np.arange(s1 - s0) / SR
    sig = 0.14 * np.exp(-lt * 140.0) * np.sin(2 * np.pi * 1100.0 * lt)
    L[s0:s1] += sig
    R[s0:s1] += sig


def add_chime(L: np.ndarray, R: np.ndarray, t_sec: float, freq: float, gain: float = 0.14):
    s0 = int(t_sec * SR)
    s1 = min(len(L), s0 + int(0.65 * SR))
    if s1 <= s0:
        return
    lt = np.arange(s1 - s0) / SR
    env = np.exp(-lt * 5.2) * (1.0 - np.exp(-lt * 200.0))
    sig = gain * env * np.sin(2 * np.pi * freq * lt)
    L[s0:s1] += sig * 0.92
    R[s0:s1] += sig


def build_after_hours_soundscape(duration_s: float) -> np.ndarray:
    n = int(duration_s * SR)
    t = np.arange(n, dtype=np.float64) / SR
    L = np.zeros(n, dtype=np.float64)
    R = np.zeros(n, dtype=np.float64)

    # Warm nocturnal Rhodes-like detuned pad (96 BPM feel)
    chords = [
        (0.0, 4.5, [110.0, 164.81, 220.0, 261.63]),
        (4.5, 11.7, [87.31, 130.81, 174.61, 220.0, 329.63]),
        (11.7, 19.6, [73.42, 110.0, 174.61, 220.0, 261.63]),
        (19.6, 27.1, [82.41, 123.47, 164.81, 246.94, 293.66]),
        (27.1, 33.1, [87.31, 130.81, 174.61, 220.0, 329.63]),
        (33.1, duration_s, [110.0, 164.81, 220.0, 329.63]),
    ]
    pl, pr = np.zeros(n), np.zeros(n)
    for cs, ce, freqs in chords:
        s0, s1 = int(cs * SR), min(n, int(ce * SR))
        lt = np.arange(s1 - s0) / SR
        fade = np.minimum(1.0, lt / 0.18) * np.minimum(1.0, (ce - cs - lt) / 0.18)
        sl, sr_v = np.zeros(s1 - s0), np.zeros(s1 - s0)
        for f in freqs:
            sl += np.sin(2 * np.pi * (f * 0.9975) * lt)
            sr_v += np.sin(2 * np.pi * (f * 1.0025) * lt)
        pl[s0:s1] += 0.065 * fade * sl / len(freqs) * 2.4
        pr[s0:s1] += 0.065 * fade * sr_v / len(freqs) * 2.4
    L += lowpass(pl, 950.0)
    R += lowpass(pr, 950.0)

    # Gentle nocturnal 96 BPM muted pulse (0.625s beat) from 4.5s to 33.0s
    beat = 4.5
    rng = np.random.default_rng(77)
    while beat < 32.8:
        s0 = int(beat * SR)
        s1 = min(n, s0 + int(0.16 * SR))
        lt = np.arange(s1 - s0) / SR
        kf = 45.0 + 70.0 * np.exp(-lt * 32.0)
        kick = 0.22 * np.exp(-lt * 14.0) * np.sin(2.0 * np.pi * np.cumsum(kf) / SR)
        L[s0:s1] += kick
        R[s0:s1] += kick

        h0 = int((beat + 0.3125) * SR)
        h1 = min(n, h0 + int(0.024 * SR))
        if h1 > h0:
            hlt = np.arange(h1 - h0) / SR
            sh = bandpass(rng.normal(0.0, 1.0, h1 - h0), 4800.0, 8200.0) * np.exp(-hlt * 110.0) * 0.032
            L[h0:h1] += sh * 0.85
            R[h0:h1] += sh
        beat += 0.625

    # Live typing keystrokes synced to clip_01_delegation.mp4 (9.5s - 11.4s)
    for idx in range(28):
        add_keystroke(L, R, 9.50 + idx * 0.068, idx + 10)

    # Real UI click foley on button presses
    add_ui_click(L, R, 12.15)  # Assign to OWL
    add_ui_click(L, R, 15.25)  # Full Details
    add_ui_click(L, R, 24.40)  # Verification tab

    # Subtle confirmation chimes on real verification
    add_chime(L, R, 20.80, 523.25, 0.12)
    add_chime(L, R, 21.80, 659.25, 0.14)

    fade_in = np.minimum(1.0, t / 0.15)
    fade_out = np.minimum(1.0, (duration_s - t) / 0.80)
    L *= fade_in * fade_out
    R *= fade_in * fade_out

    peak = max(np.max(np.abs(L)), np.max(np.abs(R)), 1e-6)
    scale = 0.86 / peak
    L = np.tanh(L * scale) * 0.90
    R = np.tanh(R * scale) * 0.90
    return np.stack([L, R], axis=0).astype(np.float32)

