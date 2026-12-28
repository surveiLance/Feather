"""Cut the court sounds from our own court video. Usage in README.md."""
from array import array
from pathlib import Path
import argparse
import math
import random
import subprocess
import sys
import wave

RATE = 48000
# File, contact time in the video (s), length (ms), fade-out starts (ms),
# high-pass (Hz), peak level.
TAKES = [
    # Racket hits, picked by matching the sound with the swing on screen.
    ("jumpSmash", 31.170, 320, 250, 60, .60),
    ("smash", 61.445, 310, 230, 60, .55),
    ("clear", 57.855, 330, 210, 60, .47),
    ("drop", 41.905, 190, 60, 150, .60),
    ("lift", 13.520, 205, 65, 200, .64),
    ("medium1", 34.915, 120, 40, 200, .80),
    ("medium2", 54.584, 105, 40, 200, .86),
    ("net1", 14.942, 95, 25, 300, .70),
    ("net2", 23.505, 90, 25, 300, .70),
    ("defend", 47.275, 130, 35, 250, .78),
    # Shoes: short contacts, then rubber skids and chirps.
    ("step1", 47.145, 75, 25, 160, .60),
    ("step2", 55.150, 80, 30, 160, .60),
    ("step3", 60.565, 75, 25, 160, .60),
    ("step4", 55.060, 80, 25, 160, .60),
    ("chirp1", 28.250, 80, 25, 300, .60),
    ("chirp2", 44.750, 75, 25, 300, .60),
    ("chirp3", 58.665, 100, 40, 300, .60),
    ("squeak1", 32.450, 130, 85, 700, .70),
    ("squeak2", 37.425, 105, 65, 700, .70),
    ("squeak3", 4.690, 85, 50, 700, .70),
    ("squeak4", 40.330, 110, 70, 700, .70),
    ("squeak5", 45.050, 130, 85, 700, .70),
]

# How the big hits are finished. The racket whips through the air before a
# smash, and that swish is half of its sound, so it is made here (ms). Then how
# loud each moment after the contact is, as (ms, dB): a short solid crack first
# and the hall well below it.
SHAPES = {
    "jumpSmash": (38, [(0, 0), (58, 0), (78, -10), (120, -14), (210, -14), (282, -22)]),
    "smash": (38, [(0, 0), (52, 0), (72, -10), (120, -14), (200, -15), (272, -24)]),
    "clear": (26, [(0, 0), (22, -4), (60, -11), (120, -16), (220, -19), (304, -30)]),
    "drop": (0, [(0, 0), (20, -7), (60, -17), (120, -28), (190, -40)]),
    "lift": (0, [(0, 0), (38, -1), (60, -10), (100, -18), (205, -36)]),
}


def between(points, at):
    for (a, x), (b, y) in zip(points, points[1:]):
        if at <= b:
            return x + (y - x) * max(0, at - a) / (b - a)
    return points[-1][1]


def shape(samples, swish, points):
    """Follow the loudness in `points`, and put the swish in front."""
    step, floor = 240, 120  # 5 ms, and a level so quiet it is only hiss
    level = []
    for i in range(0, len(samples), step):
        part = samples[max(0, i - step):i + 2 * step]
        level.append(max(floor, math.sqrt(sum(v * v for v in part) / len(part))))
    top = max(level[:6])
    # Never louder by more than 7 dB, so no noise is pulled up.
    gains = [min(7, between(points, i * 5) - 20 * math.log10(v / top)) for i, v in enumerate(level)]
    out = []
    for i, v in enumerate(samples):
        k = i / step
        a = int(k)
        b = min(a + 1, len(gains) - 1)
        out.append(v * 10 ** ((gains[a] + (gains[b] - gains[a]) * (k - a)) / 20))
    noise, low, high, air = random.Random(7), 0, 0, []
    for i in range(swish * 48):
        t = i / (swish * 48)
        # The pitch of the air climbs with the racket.
        high += (noise.uniform(-1, 1) - high) * (.18 + .3 * t)
        low += (high - low) * .06
        air.append((high - low) * top * 4 * t ** 1.7)
    return (air + out)[:len(samples)]


def trim(source, out, name, at, duration, fade, cutoff, peak):
    before = 60
    raw = subprocess.check_output([
        'ffmpeg', '-v', 'error', '-ss', f'{at - before / 1000:.4f}',
        '-i', str(source), '-t', str((duration + 2 * before) / 1000),
        '-vn', '-ac', '1', '-ar', str(RATE), '-af',
        f'highpass=f={cutoff},highpass=f={cutoff},lowpass=f=15000',
        '-f', 's16le', '-',
    ])
    samples = array('h', raw)
    if sys.byteorder == 'big':
        samples.byteswap()
    # Start right at the contact: the first sample near the marked time that
    # reaches a fifth of the local peak.
    low, high = (before - 6) * 48, (before + 45) * 48
    loudest = max(map(abs, samples[low:high]))
    start = next(i for i in range(low, high) if abs(samples[i]) > loudest * .2) - 48
    samples = samples[start:start + duration * 48]
    if len(samples) != duration * 48:
        raise ValueError(f'Missing audio for {name}')
    samples = shape(samples, *SHAPES[name]) if name in SHAPES else list(samples)
    gain = 32767 * peak / max(map(abs, samples))
    for i, sample in enumerate(samples):
        ms = i / 48
        env = min(1, ms) * min(1, (duration - ms) / (duration - fade)) ** 2
        samples[i] = round(sample * gain * env)
    samples = array('h', samples)
    with wave.open(str(out / f'{name}.wav'), 'wb') as wav:
        wav.setparams((1, 2, RATE, len(samples), 'NONE', 'not compressed'))
        wav.writeframes(samples.tobytes())


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('video', type=Path)
    parser.add_argument('destination', type=Path)
    args = parser.parse_args()
    args.destination.mkdir(exist_ok=True, parents=True)
    for take in TAKES:
        trim(args.video, args.destination, *take)
