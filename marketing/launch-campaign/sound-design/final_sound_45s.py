import numpy as np
from scipy.signal import butter, lfilter

SR = 44100


def lowpass(sig: np.ndarray, cutoff: float, order: int = 2) -> np.ndarray:
    b, a = butter(order, cutoff / (0.5 * SR), btype="low")
    return lfilter(b, a, sig)


def bandpass(sig: np.ndarray, lo: float, hi: float, order: int = 2) -> np.ndarray:
    b, a = butter(order, [lo / (0.5 * SR), hi / (0.5 * SR)], btype="band")
    return lfilter(b, a, sig)


def add_sub(L: np.ndarray, R: np.ndarray, t_sec: float, gain: float = 0.34):
    s0 = int(t_sec * SR)
    s1 = min(len(L), s0 + int(0.45 * SR))
    if s1 <= s0:
        return
    lt = np.arange(s1 - s0) / SR
    freq = 44.0 + 75.0 * np.exp(-lt * 20.0)
    sig = gain * np.exp(-lt * 7.5) * (1.0 - np.exp(-lt * 220.0)) * np.sin(2 * np.pi * np.cumsum(freq) / SR)
    L[s0:s1] += sig
    R[s0:s1] += sig


def add_click(L: np.ndarray, R: np.ndarray, t_sec: float):
    s0 = int(t_sec * SR)
    s1 = min(len(L), s0 + int(0.03 * SR))
    if s1 <= s0:
        return
    lt = np.arange(s1 - s0) / SR
    sig = 0.10 * np.exp(-lt * 150.0) * np.sin(2 * np.pi * 1150.0 * lt)
    L[s0:s1] += sig
    R[s0:s1] += sig


def add_chime(L: np.ndarray, R: np.ndarray, t_sec: float, freq: float):
    s0 = int(t_sec * SR)
    s1 = min(len(L), s0 + int(0.65 * SR))
    if s1 <= s0:
        return
    lt = np.arange(s1 - s0) / SR
    sig = 0.13 * np.exp(-lt * 5.0) * (1.0 - np.exp(-lt * 200.0)) * np.sin(2 * np.pi * freq * lt)
    L[s0:s1] += sig * 0.94
    R[s0:s1] += sig


def build_final_sound_45s(duration_s: float = 45.0) -> np.ndarray:
    n = int(duration_s * SR)
    t = np.arange(n, dtype=np.float64) / SR
    L = np.zeros(n, dtype=np.float64)
    R = np.zeros(n, dtype=np.float64)

    chords = [
        (0.0, 4.0, [110.0, 164.81, 220.0]),
        (4.0, 9.0, [110.0, 164.81, 220.0, 261.63]),
        (9.0, 16.0, [87.31, 130.81, 174.61, 220.0]),
        (16.0, 24.0, [73.42, 110.0, 174.61, 220.0]),
        (24.0, 32.0, [82.41, 123.47, 164.81, 246.94]),
        (32.0, 39.0, [87.31, 130.81, 174.61, 220.0]),
        (39.0, duration_s, [110.0, 164.81, 220.0, 329.63]),
    ]
    pl, pr = np.zeros(n), np.zeros(n)
    for cs, ce, freqs in chords:
        s0, s1 = int(cs * SR), min(n, int(ce * SR))
        lt = np.arange(s1 - s0) / SR
        fade = np.minimum(1.0, lt / 0.2) * np.minimum(1.0, (ce - cs - lt) / 0.2)
        sl, sr_v = np.zeros(s1 - s0), np.zeros(s1 - s0)
        for f in freqs:
            sl += np.sin(2 * np.pi * (f * 0.9975) * lt)
            sr_v += np.sin(2 * np.pi * (f * 1.0025) * lt)
        pl[s0:s1] += 0.065 * fade * sl / len(freqs) * 2.3
        pr[s0:s1] += 0.065 * fade * sr_v / len(freqs) * 2.3
    L += lowpass(pl, 900.0)
    R += lowpass(pr, 900.0)

    # Restrained 92 BPM pulse (0.652s beat) from 4.0s to 41.5s
    beat = 4.0
    rng = np.random.default_rng(101)
    while beat < 41.5:
        s0 = int(beat * SR)
        s1 = min(n, s0 + int(0.15 * SR))
        lt = np.arange(s1 - s0) / SR
        kf = 44.0 + 68.0 * np.exp(-lt * 32.0)
        kick = 0.20 * np.exp(-lt * 14.5) * np.sin(2 * np.pi * np.cumsum(kf) / SR)
        L[s0:s1] += kick
        R[s0:s1] += kick

        h0 = int((beat + 0.326) * SR)
        h1 = min(n, h0 + int(0.022 * SR))
        if h1 > h0:
            hlt = np.arange(h1 - h0) / SR
            sh = bandpass(rng.normal(0.0, 1.0, h1 - h0), 4600.0, 7800.0) * np.exp(-hlt * 115.0) * 0.026
            L[h0:h1] += sh * 0.85
            R[h0:h1] += sh
        beat += 0.652

    for st in [0.15, 1.65, 4.0, 42.0]:
        add_sub(L, R, st, 0.32)

    for ct in [6.0, 11.0, 18.0, 26.0, 34.0, 39.0]:
        add_click(L, R, ct)

    add_chime(L, R, 28.5, 523.25)
    add_chime(L, R, 35.5, 659.25)

    fade_in = np.minimum(1.0, t / 0.15)
    fade_out = np.minimum(1.0, (duration_s - t) / 0.85)
    L *= fade_in * fade_out
    R *= fade_in * fade_out

    peak = max(np.max(np.abs(L)), np.max(np.abs(R)), 1e-6)
    scale = 0.86 / peak
    L = np.tanh(L * scale) * 0.90
    R = np.tanh(R * scale) * 0.90
    return np.stack([L, R], axis=0).astype(np.float32)

