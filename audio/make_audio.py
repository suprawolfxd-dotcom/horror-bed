"""THE 3:07 PHOTO - synthesized sound bed, timed to the picture (30 fps, 750 frames = 25 s).

No voice track here (no TTS available), so the captions carry the lines. Everything is synthesized:
heartbeat, clock tick, door creaks, a phone buzz, stingers and a low drone. Output: out/horror_audio.wav
"""
import numpy as np
import wave
import sys

SR = 44100
DUR = 25.0
N = int(SR * DUR)
rng = np.random.default_rng(307)
mix = np.zeros(N)


def add(sig: np.ndarray, t: float, gain: float = 1.0):
    i = int(t * SR)
    if i >= N or i < 0:
        return
    end = min(N, i + len(sig))
    mix[i:end] += gain * sig[: end - i]


def env(n: int, attack: float, decay: float) -> np.ndarray:
    t = np.arange(n) / SR
    a = np.minimum(t / max(attack, 1e-4), 1.0)
    return a * np.exp(-t / decay)


def thump(freq: float, dur: float, decay: float) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    return np.sin(2 * np.pi * freq * t) * env(n, 0.004, decay)


def noise(dur: float) -> np.ndarray:
    return rng.standard_normal(int(dur * SR))


def lowpass(x: np.ndarray, k: int) -> np.ndarray:
    kernel = np.ones(k) / k
    return np.convolve(x, kernel, mode="same")


def creak(dur: float, f0: float, f1: float) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    freq = np.linspace(f0, f1, n)
    phase = 2 * np.pi * np.cumsum(freq) / SR
    tone = 0.35 * np.sign(np.sin(phase)) * np.abs(np.sin(phase)) ** 0.5
    wobble = 0.6 + 0.4 * np.sin(2 * np.pi * 7 * t)
    return (tone * wobble + 0.25 * lowpass(noise(dur), 40)) * env(n, 0.05, dur * 0.5)


# ---- drone: low, slowly rising, under the whole piece after the first beats ----
t_all = np.arange(N) / SR
drone_gain = np.clip((t_all - 2.5) / 8.0, 0, 1) * 0.10 + np.clip((t_all - 17.0) / 4.0, 0, 1) * 0.06
drone = np.sin(2 * np.pi * 55 * t_all) + 0.6 * np.sin(2 * np.pi * 82.4 * t_all + 0.7)
drone *= 0.6 + 0.4 * np.sin(2 * np.pi * 0.11 * t_all)
mix += drone_gain * drone

# ---- heartbeat, fast at the start (0-2.5 s) ----
for start in np.arange(0.0, 2.5, 0.42):
    add(thump(58, 0.22, 0.05), start, 0.9)
    add(thump(48, 0.18, 0.05), start + 0.16, 0.6)

# ---- phone: a short notification ping at 2.5 s (frame 75), a buzz at 16 s (frame 480) ----
ping = np.sin(2 * np.pi * 1760 * np.arange(int(0.25 * SR)) / SR) * env(int(0.25 * SR), 0.002, 0.08)
add(ping, 2.5, 0.35)
buzz_n = int(0.7 * SR)
buzz = np.sign(np.sin(2 * np.pi * 95 * np.arange(buzz_n) / SR)) * 0.25 * env(buzz_n, 0.01, 0.5)
add(buzz, 16.0, 0.6)

# ---- clock ticks while 3:04 is on screen (frames 151-224, 5.0-7.5 s) ----
for t in np.arange(5.0, 7.47, 0.5):
    tick = np.sign(rng.standard_normal(int(0.012 * SR))) * np.exp(-np.arange(int(0.012 * SR)) / (0.003 * SR))
    add(tick * 0.45, t, 1.0)

# ---- door and house creaks ----
add(creak(1.2, 280, 620), 7.5, 0.55)    # someone's in the hall (frame 225)
add(thump(1800, 0.06, 0.01), 10.0, 0.25)  # metal click of the handle lever (frame 300)
add(creak(1.6, 200, 480), 11.0, 0.5)    # the door opens a crack (frame 330)

# ---- sting at the photo of Ana under the covers (16.0 s), and the scrape under the bed ----
sting_n = int(1.6 * SR)
st = np.sin(2 * np.pi * 880 * np.arange(sting_n) / SR) + 0.7 * np.sin(2 * np.pi * 1318 * np.arange(sting_n) / SR)
add(st * env(sting_n, 0.003, 0.5) * 0.35, 16.0, 1.0)
add(lowpass(noise(0.9), 6) * env(int(0.9 * SR), 0.01, 0.3) * 0.8, 16.0, 1.0)
for t in np.arange(20.0, 21.2, 0.11):  # fingers dragging along the floor (frames 600-640)
    add(lowpass(noise(0.05), 3) * env(int(0.05 * SR), 0.005, 0.02) * 0.6, t, 1.0)

# ---- bass drop as the clock turns 3:07 (19.0 s, frame 570) ----
drop_n = int(1.8 * SR)
t_d = np.arange(drop_n) / SR
f_d = 92 * np.exp(-t_d * 1.6) + 26
drop = np.sin(2 * np.pi * np.cumsum(f_d) / SR) * env(drop_n, 0.01, 0.9)
add(drop * 0.9, 19.0, 1.0)

# ---- final sting on the red 3:07 AM card (22.0 s, frame 660) ----
fin_n = int(1.4 * SR)
t_f = np.arange(fin_n) / SR
add(thump(40, 1.4, 0.6) * 1.0, 22.0, 1.0)
add((np.sin(2 * np.pi * 1046 * t_f) + np.sin(2 * np.pi * 1244 * t_f)) * env(fin_n, 0.002, 0.45) * 0.25, 22.0, 1.0)

# ---- normalise with headroom, fade the very end ----
peak = np.max(np.abs(mix))
mix = mix / peak * 0.85
fade = int(0.5 * SR)
mix[-fade:] *= np.linspace(1, 0, fade)
pcm = np.clip(mix * 32767, -32768, 32767).astype("<i2")

out = sys.argv[1] if len(sys.argv) > 1 else "out/horror_audio.wav"
with wave.open(out, "wb") as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print("wrote", out, f"{DUR:.1f}s", f"peak {peak:.3f}")
