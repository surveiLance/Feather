"""Cut the court sounds from our own court video. Usage in README.md."""
from array import array
from pathlib import Path
import argparse
import subprocess
import sys
import wave

RATE = 48000
# File, contact time in the video (s), length (ms), fade-out starts (ms),
# high-pass (Hz), peak level.
TAKES = [
    # Racket hits, picked by matching the sound with the swing on screen.
    ("jumpSmash", 31.170, 300, 110, 90, .98),
    ("smash1", 61.445, 240, 80, 120, .95),
    ("smash2", 41.905, 230, 80, 120, .95),
    ("clear1", 54.584, 210, 65, 150, .92),
    ("clear2", 57.855, 220, 65, 150, .92),
    ("medium1", 34.915, 120, 40, 200, .86),
    ("medium2", 13.520, 150, 45, 200, .86),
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
    # reaches a fifth of the local peak, less a millisecond of lead-in.
    low, high = (before - 6) * 48, (before + 45) * 48
    loudest = max(map(abs, samples[low:high]))
    start = next(i for i in range(low, high) if abs(samples[i]) > loudest * .2) - 48
    samples = samples[start:start + duration * 48]
    if len(samples) != duration * 48:
        raise ValueError(f'Missing audio for {name}')
    gain = 32767 * peak / max(map(abs, samples))
    for i, sample in enumerate(samples):
        ms = i / 48
        env = min(1, ms) * min(1, (duration - ms) / (duration - fade)) ** 2
        samples[i] = round(sample * gain * env)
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
