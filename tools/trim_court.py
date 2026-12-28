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

# Racket hits from the rally clip, each named by following the shuttle after it.
# A hit there is a crack with a second tap about 32 ms later, which tells it
# from a shoe. There is no clean block, so defend stays from the first video.
# The last number is lead-in (ms): the racket whips through the air before the
# smash, and that swish is half of its sound. The hall ring stays in as well.
RALLY = [
    ("jumpSmash", 5.797, 320, 270, 60, .98, 38),
    ("smash", 5.797, 310, 250, 60, .98, 38),
    ("clear", 11.530, 330, 230, 60, .95, 26),
    ("drop", 8.479, 190, 60, 150, .92),
    ("lift", 4.418, 205, 65, 200, .90),
    ("medium1", 2.990, 120, 50, 200, .86),
    ("medium2", 3.622, 105, 40, 200, .86),
    ("net1", 1.211, 95, 35, 300, .70),
    ("net2", 1.898, 90, 40, 300, .70),
]


def trim(source, out, name, at, duration, fade, cutoff, peak, lead=1, search=(-6, 45)):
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
    # reaches a fifth of the local peak, less the lead-in.
    low, high = (before + search[0]) * 48, (before + search[1]) * 48
    loudest = max(map(abs, samples[low:high]))
    start = next(i for i in range(low, high) if abs(samples[i]) > loudest * .2) - lead * 48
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
    parser.add_argument('--rally', action='store_true', help='cut the hits of the rally clip')
    args = parser.parse_args()
    args.destination.mkdir(exist_ok=True, parents=True)
    for take in RALLY if args.rally else TAKES:
        # The rally marks are exact: other sounds sit just before some hits.
        trim(args.video, args.destination, *take, search=(-4, 6) if args.rally else (-6, 45))
