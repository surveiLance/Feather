"""Extract short court sounds from the supplied rally. Usage in README.md."""
from array import array
from pathlib import Path
import argparse
import subprocess
import sys
import wave

RATE = 48000
# File, start of source window, leading noise (ms), length after trim (ms),
# fade-out starts (ms), high-pass frequency, peak level.
TAKES = [
    ("jumpSmash",7.094, 51, 236, 95, 120, .98),
    ("smash1",  7.094, 53, 153, 44, 285, .92),
    ("smash2", 17.732, 44, 118, 34, 285, .95),
    ("medium1", 2.724, 41, 124, 37, 285, .86),
    ("medium2",21.705, 41, 114, 36, 285, .88),
    ("net1",    5.889, 39,  81, 15, 350, .70),
    ("net2",   10.153, 41,  69, 13, 350, .71),
    ("defend",  7.396, 42,  76, 17, 320, .74),
    ("plant",   5.031, 28, 197, 68,  65, .65),
    ("soft",    6.548, 22, 148, 64,  75, .59),
    ("skid",    4.727, 37, 136, 49, 350, .67),
]


def trim(source, out, name, window, skip, duration, fade, cutoff, peak):
    # Warm up the filters before the cut. Discard the warm-up and any crowd
    # noise before the attack so the cue can start at the contact frame.
    warmup = 35
    raw = subprocess.check_output([
        'ffmpeg', '-v', 'error', '-ss', str(window - warmup / 1000),
        '-i', str(source), '-t', str((duration + skip + warmup) / 1000),
        '-ac', '1', '-ar', str(RATE), '-af',
        f'highpass=f={cutoff},highpass=f=165,lowpass=f=13500',
        '-f', 's16le', '-',
    ])
    samples = array('h', raw)[(warmup + skip) * 48:]
    if sys.byteorder == 'big':
        samples.byteswap()
    if len(samples) != duration * 48:
        raise ValueError(f'Missing audio for {name}')
    gain = 32767 * peak / max(map(abs, samples))
    for i, sample in enumerate(samples):
        ms = i / 48
        env = min(1, ms / 2) * min(1, (duration - ms) / (duration - fade)) ** 2
        samples[i] = round(sample * gain * env)
    with wave.open(str(out / f'{name}.wav'), 'wb') as wav:
        wav.setparams((1, 2, RATE, len(samples), 'NONE', 'not compressed'))
        wav.writeframes(samples.tobytes())


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('rally', type=Path)
    parser.add_argument('destination', type=Path)
    args = parser.parse_args()
    args.destination.mkdir(exist_ok=True, parents=True)
    for take in TAKES:
        trim(args.rally, args.destination, *take)
