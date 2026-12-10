"""Builds the story soundtrack: an original, seamless 64-second loop (90 BPM, 24 bars).

Everything is synthesised here from sine/saw waves and noise, so the music has no
third-party rights. Output: assets/story-music.opus.webm and assets/story-music.mp3
(normalised to about -16 LUFS by ffmpeg's loudnorm).

    python3 scripts/make-story-music.py
"""
import os
import subprocess
import tempfile
import wave

import numpy as np

SR = 44100
BPM = 90
BEAT = 60 / BPM
BARS = 24
LENGTH = BARS * 4 * BEAT  # 64 s
N = int(round(LENGTH * SR))
rng = np.random.default_rng(7)
mix = np.zeros((N, 2))


def note_hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


def add(signal, start_s, pan=0.0, gain=1.0):
    """Adds a mono signal at start_s, wrapping past the end so the loop is seamless."""
    i = int(round(start_s * SR)) % N
    left, right = gain * np.sqrt((1 - pan) / 2), gain * np.sqrt((1 + pan) / 2)
    idx = (np.arange(len(signal)) + i) % N
    np.add.at(mix[:, 0], idx, signal * left)
    np.add.at(mix[:, 1], idx, signal * right)


def env(n, attack, release):
    e = np.ones(n)
    a, r = int(attack * SR), int(release * SR)
    if a:
        e[:a] = np.linspace(0, 1, a)
    if r:
        e[-r:] *= np.linspace(1, 0, r)
    return e


def lowpass(x, cutoff):
    alpha = 1 - np.exp(-2 * np.pi * cutoff / SR)
    y = np.empty_like(x)
    acc = 0.0
    for k, v in enumerate(x):
        acc += alpha * (v - acc)
        y[k] = acc
    return y


# A minor-ish progression, two bars per chord: Am9, Fmaj7, Cmaj7, G6 (x3)
CHORDS = [[57, 60, 64, 67, 71], [53, 57, 60, 64, 69], [48, 55, 59, 64, 67], [55, 59, 62, 64, 67]]
ROOTS = [45, 41, 48, 43]

for bar in range(0, BARS, 2):
    chord = CHORDS[(bar // 2) % 4]
    start = bar * 4 * BEAT
    dur = 8 * BEAT
    n = int(dur * SR) + int(1.5 * SR)
    t = np.arange(n) / SR
    # Pad: detuned saws, low-passed, slow attack and a tail that overlaps the next chord.
    pad = np.zeros(n)
    for m in chord[:4]:
        for det in (-0.08, 0.08):
            f = note_hz(m) * 2 ** (det / 12)
            pad += 2 * ((t * f) % 1) - 1
    pad = lowpass(pad / 8, 900) * env(n, 1.2, 1.6) * (0.85 + 0.15 * np.sin(2 * np.pi * 0.25 * t))
    add(pad, start, pan=-0.15, gain=0.22)
    add(pad, start + 0.012, pan=0.15, gain=0.22)
    # Bass: soft sine on the root, quarter notes with a gentle pulse.
    for beat in range(8):
        bn = int(BEAT * 0.9 * SR)
        bt = np.arange(bn) / SR
        f = note_hz(ROOTS[(bar // 2) % 4])
        b = np.sin(2 * np.pi * f * bt) + 0.25 * np.sin(4 * np.pi * f * bt)
        add(b * env(bn, 0.01, 0.25) * np.exp(-bt * 2.2), start + beat * BEAT, gain=0.32 if beat % 2 == 0 else 0.22)
    # Arpeggio: plucked notes (Karplus-Strong), eighth notes, enters after the first 4 bars.
    if bar >= 4:
        pattern = [0, 2, 4, 2, 1, 3, 4, 3]
        for k in range(16):
            m = chord[pattern[k % 8]] + 12
            f = note_hz(m)
            period = int(SR / f)
            pn = int(1.2 * SR)
            buf = rng.uniform(-1, 1, period)
            out = np.empty(pn)
            for s in range(pn):
                out[s] = buf[s % period]
                buf[s % period] = 0.996 * 0.5 * (buf[s % period] + buf[(s + 1) % period])
            add(lowpass(out, 3500) * env(pn, 0.002, 0.3), start + k * BEAT / 2, pan=0.35 if k % 2 else -0.35, gain=0.16)

# Drums from bar 8: soft kick on 1 and 3, closed hat on the off-beats, a brush on 4.
for bar in range(8, BARS):
    start = bar * 4 * BEAT
    for beat in (0, 2):
        kn = int(0.35 * SR)
        kt = np.arange(kn) / SR
        f = 55 + 70 * np.exp(-kt * 30)
        kick = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-kt * 9)
        add(kick, start + beat * BEAT, gain=0.5)
    for half in range(8):
        if half % 2:
            hn = int(0.06 * SR)
            hat = np.diff(rng.uniform(-1, 1, hn + 1)) * np.exp(-np.arange(hn) / SR * 60)
            add(hat, start + half * BEAT / 2, pan=0.25, gain=0.07)
    bn = int(0.25 * SR)
    brush = lowpass(rng.uniform(-1, 1, bn), 2500) * np.exp(-np.arange(bn) / SR * 14)
    add(brush, start + 3 * BEAT, pan=-0.2, gain=0.18)

mix /= np.max(np.abs(mix)) * 1.05
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
with tempfile.TemporaryDirectory() as tmp:
    wav_path = os.path.join(tmp, 'music.wav')
    with wave.open(wav_path, 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((mix * 32767).astype('<i2').tobytes())
    norm = ['-af', 'loudnorm=I=-16:TP=-1.5:LRA=11']
    for name, codec in (('story-music.opus.webm', ['-c:a', 'libopus', '-b:a', '64k']),
                        ('story-music.mp3', ['-c:a', 'libmp3lame', '-b:a', '96k'])):
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav_path, *norm, '-ar', '48000' if 'opus' in name else '44100',
                        *codec, os.path.join(root, 'assets', name)], check=True)
print(f'{LENGTH:.1f} s loop written to assets/story-music.opus.webm and assets/story-music.mp3')
