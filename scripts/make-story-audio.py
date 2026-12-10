"""Builds the /story/ soundtrack: three music layers and one sound-effects file.

Everything is synthesised here (no samples), so it carries no third-party rights.
The three layers share key (D minor), tempo (90 BPM) and length (24 bars = 64 s),
so the page can play them together and cross-fade between them by chapter:

  calm     piano and pad              hero and journey
  tension  drones, heartbeat, swells  the turning point ("you know nothing")
  drive    drums, bass, arpeggio,     today, game, back-end, mobile
           lead melody

Sound effects live in one file at fixed slots (SFX_SLOTS, seconds), mirrored in
story/index.html.

Requires numpy, scipy and ffmpeg.   python3 scripts/make-story-audio.py
"""
import os
import subprocess
import tempfile
import wave

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

SR = 44100
BPM = 90
BEAT = 60 / BPM
BAR = 4 * BEAT
BARS = 24
N = int(round(BARS * BAR * SR))  # 64 s
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rng = np.random.default_rng(2027)

SFX_SLOTS = {'pop': 0, 'thunder': 3, 'glitch': 9, 'whoosh': 12, 'coin': 15, 'powerup': 18, 'sad': 21,
             'fanfare': 24, 'click': 27, 'chime': 30, 'ping': 33, 'resolve': 36}
SFX_LENGTH = 39


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def t_of(n):
    return np.arange(n) / SR


def lp(x, f, order=2):
    return sosfilt(butter(order, min(f, SR / 2 - 100) / (SR / 2), 'low', output='sos'), x)


def hp(x, f, order=2):
    return sosfilt(butter(order, f / (SR / 2), 'high', output='sos'), x)


def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo / (SR / 2), hi / (SR / 2)], 'band', output='sos'), x)


def adsr(n, a=0.005, d=0.1, s=0.7, r=0.2):
    e = np.full(n, float(s))
    ai, di, ri = int(a * SR), int(d * SR), int(r * SR)
    ai = max(1, min(ai, n)); e[:ai] = np.linspace(0, 1, ai)
    if di and ai + di < n:
        e[ai:ai + di] = np.linspace(1, s, di)
    if ri and ri < n:
        e[-ri:] *= np.linspace(1, 0, ri)
    return e


class Track:
    """A stereo buffer that wraps at the end, so every loop is seamless."""

    def __init__(self, n=N, wrap=True):
        self.x = np.zeros((n, 2))
        self.wrap = wrap

    def add(self, sig, at, pan=0.0, gain=1.0):
        sig = np.asarray(sig)
        if sig.ndim == 1:
            l, r = np.sqrt((1 - pan) / 2), np.sqrt((1 + pan) / 2)
            sig = np.stack([sig * l, sig * r], 1)
        i = int(round(at * SR))
        n = len(self.x)
        if self.wrap:
            idx = (np.arange(len(sig)) + i) % n
            np.add.at(self.x, idx, sig * gain)
        else:
            end = min(n, i + len(sig))
            self.x[i:end] += sig[:end - i] * gain


def reverb(x, seconds=2.2, wet=0.25, tone=5000, wrap=True):
    n = int(seconds * SR)
    t = t_of(n)
    ir = np.stack([rng.standard_normal(n), rng.standard_normal(n)], 1) * np.exp(-t * 6.9 / seconds)[:, None]
    ir = np.stack([lp(ir[:, 0], tone), lp(ir[:, 1], tone)], 1)
    ir[:int(0.02 * SR)] = 0  # pre-delay
    ir /= np.sqrt(np.sum(ir ** 2))
    out = np.zeros_like(x)
    for c in range(2):
        y = fftconvolve(x[:, c], ir[:, c])
        if wrap:
            w = y[:len(x)].copy()
            tail = y[len(x):]
            w[:len(tail)] += tail
        else:
            w = y[:len(x)]
        out[:, c] = w
    return x * (1 - wet) + out * wet * 3


def delay(x, seconds, feedback=0.35, mix=0.25, wrap=True):
    d = int(seconds * SR)
    out = x.copy()
    tap = x.copy()
    for _ in range(5):
        tap = np.roll(tap, d, axis=0) * feedback if wrap else np.concatenate([np.zeros((d, 2)), tap[:-d]]) * feedback
        tap = tap[:, ::-1]  # ping-pong
        out += tap * mix / feedback
    return out


# ---------------------------------------------------------------- instruments

def piano(m, dur, vel=0.7):
    f = hz(m)
    n = int((dur + 1.2) * SR)
    t = t_of(n)
    s = np.zeros(n)
    for k in range(1, 11):
        fk = k * f * np.sqrt(1 + 0.00035 * k * k)
        if fk > SR / 2.2:
            break
        s += np.sin(2 * np.pi * fk * t + rng.uniform(0, 6.28)) * (vel ** (0.6 + 0.25 * k)) / k ** 1.2 * np.exp(-t * (0.9 + 0.55 * k) * (f / 260) ** 0.35)
    hammer = lp(rng.standard_normal(int(0.012 * SR)), 2500) * 0.15 * vel
    s[:len(hammer)] += hammer
    rel = np.ones(n)
    ri = int(dur * SR)
    rel[ri:] = np.exp(-(t[ri:] - dur) * 9)
    return s * rel * adsr(n, a=0.002, d=0, s=1, r=0.02)


def supersaw(m, dur, voices=5, spread=0.14, cutoff=1400):
    n = int(dur * SR)
    t = t_of(n)
    out = np.zeros((n, 2))
    for v in range(voices):
        det = (v - (voices - 1) / 2) / ((voices - 1) / 2) * spread
        f = hz(m) * 2 ** (det / 12)
        saw = 2 * ((t * f + rng.uniform()) % 1) - 1
        pan = det / spread * 0.7
        out[:, 0] += saw * np.sqrt((1 - pan) / 2)
        out[:, 1] += saw * np.sqrt((1 + pan) / 2)
    out = np.stack([lp(out[:, 0], cutoff), lp(out[:, 1], cutoff)], 1)
    return out / voices


def bass(m, dur, cutoff=420, sub=0.8):
    n = int(dur * SR)
    t = t_of(n)
    f = hz(m)
    saw = 2 * ((t * f) % 1) - 1
    s = lp(saw, cutoff, 4) + sub * np.sin(2 * np.pi * f * t)
    return s * adsr(n, a=0.004, d=0.15, s=0.75, r=0.06)


def kick(gain=1.0):
    n = int(0.42 * SR)
    t = t_of(n)
    f = 46 + 95 * np.exp(-t * 32)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7.5)
    click = hp(rng.standard_normal(n), 3000) * np.exp(-t * 300) * 0.25
    return np.tanh((body + click) * 1.6) * gain


def snare():
    n = int(0.3 * SR)
    t = t_of(n)
    tone = np.sin(2 * np.pi * 190 * t) * np.exp(-t * 22)
    noise = bp(rng.standard_normal(n), 1500, 8000) * np.exp(-t * 15)
    return tone * 0.6 + noise * 0.9


def hat(open_=False):
    n = int((0.25 if open_ else 0.05) * SR)
    t = t_of(n)
    return hp(rng.standard_normal(n), 7500, 4) * np.exp(-t * (14 if open_ else 80))


def pluck(m, dur=0.35, bright=4200):
    n = int((dur + 0.3) * SR)
    t = t_of(n)
    f = hz(m)
    saw = 2 * ((t * f) % 1) - 1 + 0.5 * (2 * ((t * f * 2.003) % 1) - 1)
    lo, hi = lp(saw, 700), lp(saw, bright)
    k = np.exp(-t * 14)
    return (lo * (1 - k) + hi * k) * np.exp(-t * 5)


def lead(m, dur):
    n = int((dur + 0.15) * SR)
    t = t_of(n)
    f = hz(m) * (1 + 0.006 * np.sin(2 * np.pi * 5.2 * t) * np.clip((t - 0.25) * 3, 0, 1))
    ph = np.cumsum(f) / SR
    tone = 0.6 * (2 * (ph % 1) - 1) + 0.5 * np.sign(np.sin(2 * np.pi * ph)) * 0.5 + 0.4 * np.sin(2 * np.pi * ph)
    return lp(tone, 2600, 2) * adsr(n, a=0.02, d=0.2, s=0.8, r=0.15)


# ---------------------------------------------------------------- harmony

CHORDS = [  # two bars each: Dm(add9), Bbmaj7, F, Csus2 -> C
    [50, 57, 62, 64, 65, 69],
    [46, 53, 57, 62, 65, 69],
    [41, 53, 57, 60, 65, 69],
    [48, 55, 60, 62, 64, 67],
]
ROOTS = [38, 34, 41, 36]
MELODY = [  # (beat, midi, beats) over 8 bars
    (0, 69, 1.5), (1.5, 65, .5), (2, 67, 1), (3, 69, 1), (4, 74, 2), (6, 72, 1), (7, 69, 1),
    (8, 70, 1.5), (9.5, 69, .5), (10, 65, 1), (11, 62, 1), (12, 65, 3),
    (16, 72, 1.5), (17.5, 69, .5), (18, 65, 1), (19, 69, 1), (20, 72, 1), (21, 74, 1), (22, 76, 2),
    (24, 76, 1.5), (25.5, 74, .5), (26, 72, 1), (27, 67, 1), (28, 69, 3),
]


def chord_at(bar):
    return CHORDS[(bar // 2) % 4], ROOTS[(bar // 2) % 4]


def master(x, cut=28):
    x = np.stack([hp(x[:, 0], cut), hp(x[:, 1], cut)], 1)
    x /= np.max(np.abs(x)) + 1e-9
    return np.tanh(x * 1.4) / np.tanh(1.4)


# ---------------------------------------------------------------- layers

def calm():
    pad, keys, low = Track(), Track(), Track()
    for bar in range(0, BARS, 2):
        ch, root = chord_at(bar)
        for m in ch[1:5]:
            pad.add(supersaw(m, 2 * BAR + 1.5, cutoff=1100) * adsr(int((2 * BAR + 1.5) * SR), a=1.5, d=0, s=1, r=1.5)[:, None], bar * BAR, gain=0.10)
        if bar >= 4:
            low.add(np.sin(2 * np.pi * hz(root) * t_of(int(2 * BAR * SR))) * adsr(int(2 * BAR * SR), a=0.3, d=0, s=1, r=0.8), bar * BAR, gain=0.22)
        arp = [ch[1], ch[2], ch[3], ch[4], ch[5], ch[4], ch[3], ch[2]]
        for k in range(16):
            vel = 0.45 + 0.12 * (k % 4 == 0)
            keys.add(piano(arp[k % 8], BEAT * 0.9, vel), bar * BAR + k * BEAT / 2, pan=-0.3 + 0.6 * (k % 8) / 7, gain=0.32)
    for rep in (1, 2):  # piano melody in the second and third passes
        for beat, m, beats in MELODY:
            keys.add(piano(m, beats * BEAT, 0.8), rep * 8 * BAR + beat * BEAT, pan=0.1, gain=0.42)
    mix = pad.x + keys.x + low.x
    return master(reverb(mix, 2.6, wet=0.32))


def tension():
    tr = Track()
    n = N
    t = t_of(n)
    # Drone on D and A, slowly beating, with a filter that breathes every 4 bars.
    drone = np.zeros(n)
    for m, det in ((26, 0), (26, 0.11), (33, -0.07), (38, 0.05)):
        f = hz(m) * 2 ** (det / 12)
        drone += 2 * ((t * f) % 1) - 1
    breath = 0.5 - 0.5 * np.cos(2 * np.pi * t / (4 * BAR))
    drone = lp(drone, 180) * (0.6 + 0.4 * breath) + lp(drone, 520) * 0.25 * breath
    tr.add(drone, 0, gain=0.22)
    # Dissonant high cluster (D6 + Eb6), tremolo, entering and leaving.
    cl = (np.sin(2 * np.pi * hz(86) * t) + np.sin(2 * np.pi * hz(87) * t)) * (0.5 + 0.5 * np.sin(2 * np.pi * 6 * t))
    tr.add(cl * (0.5 - 0.5 * np.cos(2 * np.pi * t / (8 * BAR))), 0, pan=0.3, gain=0.018)
    # Heartbeat: lub-dub every bar.
    for bar in range(BARS):
        tr.add(kick(0.55), bar * BAR)
        tr.add(kick(0.35), bar * BAR + 0.28)
    # Noise swells that rise for 4 bars and cut.
    for start in range(0, BARS, 8):
        sn = int(4 * BAR * SR)
        sw = bp(rng.standard_normal(sn), 400, 3000) * np.linspace(0, 1, sn) ** 2.5
        tr.add(sw, (start + 4) * BAR, pan=-0.2, gain=0.06)
    # A low piano note on each chord change, like a clock.
    for bar in range(0, BARS, 2):
        _, root = chord_at(bar)
        tr.add(piano(root + 12, BAR, 0.6), bar * BAR, gain=0.35)
    return master(reverb(tr.x, 3.5, wet=0.4, tone=3000))


def drive():
    drums, bassline, pads, arps, leads = Track(), Track(), Track(), Track(), Track()
    duck = np.ones(N)
    kt = t_of(int(0.35 * SR))
    kenv = 1 - 0.55 * np.exp(-kt / 0.09)
    for bar in range(BARS):
        b0 = bar * BAR
        for beat in range(4):
            drums.add(kick(0.9), b0 + beat * BEAT)
            i = int((b0 + beat * BEAT) * SR)
            idx = (np.arange(len(kenv)) + i) % N
            duck[idx] = np.minimum(duck[idx], kenv)
        if bar >= 2:
            drums.add(snare(), b0 + BEAT, pan=0.05, gain=0.5)
            drums.add(snare(), b0 + 3 * BEAT, pan=0.05, gain=0.5)
        for e in range(8):
            drums.add(hat(open_=(e % 2 == 1 and bar % 4 == 3)), b0 + e * BEAT / 2, pan=0.3, gain=0.12 if e % 2 else 0.07)
        if bar % 8 == 7:  # fill
            for s16 in range(4):
                drums.add(snare(), b0 + 3 * BEAT + s16 * BEAT / 4, pan=-0.1 + 0.07 * s16, gain=0.25 + 0.08 * s16)
    for bar in range(0, BARS, 2):
        ch, root = chord_at(bar)
        for e in range(16):
            m = root + (12 if e % 4 == 2 else 0)
            bassline.add(bass(m, BEAT / 2 * 0.9), bar * BAR + e * BEAT / 2, gain=0.38)
        for m in ch[2:5]:
            pads.add(supersaw(m + 12, 2 * BAR, cutoff=2200) * adsr(int(2 * BAR * SR), a=0.05, d=0, s=1, r=0.3)[:, None], bar * BAR, gain=0.07)
        if bar >= 4:
            seq = [ch[2] + 12, ch[3] + 12, ch[4] + 12, ch[5] + 12]
            for s16 in range(32):
                arps.add(pluck(seq[s16 % 4] + (12 if s16 % 8 == 7 else 0), 0.12), bar * BAR + s16 * BEAT / 4, pan=0.4 if s16 % 2 else -0.4, gain=0.09)
    for rep in (1, 2):
        for beat, m, beats in MELODY:
            leads.add(lead(m + 12 * (rep == 2 and beat >= 16), beats * BEAT * 0.95), rep * 8 * BAR + beat * BEAT, gain=0.16)
    music = bassline.x * duck[:, None] + pads.x * duck[:, None]
    music = music + delay(arps.x, BEAT * 0.75, 0.3, 0.22)
    music = music + reverb(delay(leads.x, BEAT * 0.75, 0.35, 0.3), 2.2, wet=0.3)
    music = reverb(music, 1.6, wet=0.15) + drums.x
    return master(music)


# ---------------------------------------------------------------- sound effects

def sfx():
    tr = Track(int(SFX_LENGTH * SR), wrap=False)

    def at(name):
        return SFX_SLOTS[name]

    # Chat bubble pop.
    n = int(0.18 * SR); t = t_of(n)
    tr.add(np.sin(2 * np.pi * (700 + 900 * t / 0.18) * t) * np.exp(-t * 28), at('pop'), gain=0.6)
    # Thunder: a crack, then a long rolling rumble.
    n = int(5.5 * SR); t = t_of(n)
    crack = hp(rng.standard_normal(n), 1200) * np.exp(-t * 18) * 1.2
    rumble = lp(np.cumsum(rng.standard_normal(n)) * 0.02, 140, 4)
    roll = np.zeros(n)
    for _ in range(9):
        c = rng.uniform(0.05, 3.5); w = rng.uniform(0.15, 0.7)
        roll += np.exp(-((t - c) / w) ** 2) * rng.uniform(0.4, 1)
    rumble = rumble / (np.max(np.abs(rumble)) + 1e-9) * (0.3 + roll) * np.exp(-t * 0.55)
    thunder = np.stack([crack + rumble, crack * 0.8 + np.roll(rumble, 900)], 1)
    tr.add(reverb(thunder, 3.0, wet=0.35, tone=2500, wrap=False) * 0.9, at('thunder'))
    # Digital glitch: bit-crushed stutter.
    n = int(1.2 * SR); t = t_of(n)
    g = np.sign(np.sin(2 * np.pi * 110 * t)) * (rng.uniform(size=n) > 0.4)
    g = np.round(g * 3) / 3 * (np.sin(2 * np.pi * 9 * t) > 0) * np.exp(-t * 2)
    tr.add(bp(g + 0.3 * rng.standard_normal(n), 300, 5000), at('glitch'), gain=0.35)
    # Whoosh.
    n = int(1.2 * SR); t = t_of(n)
    w = np.zeros(n)
    for i in range(0, n, 2048):
        seg = rng.standard_normal(min(2048, n - i))
        w[i:i + len(seg)] = bp(seg, 200 + 3000 * (i / n), 600 + 6000 * (i / n))
    tr.add(w * np.sin(np.pi * t / 1.2) ** 2, at('whoosh'), gain=0.4)

    def square(f, dur, duty=0.5):
        n = int(dur * SR); t = t_of(n)
        return np.where((t * f) % 1 < duty, 1.0, -1.0) * adsr(n, 0.002, 0.05, 0.6, 0.04)

    # Coin, power-up, sad, fanfare: 8-bit squares.
    tr.add(np.concatenate([square(hz(83), 0.07), square(hz(88), 0.35) * np.exp(-t_of(int(0.35 * SR)) * 6)]), at('coin'), gain=0.18)
    up = np.concatenate([square(hz(m), 0.06) for m in (60, 64, 67, 72, 76, 79, 84, 88)])
    tr.add(up, at('powerup'), gain=0.16)
    sad = np.concatenate([square(hz(m), 0.22, 0.25) for m in (67, 66, 65)] + [square(hz(64), 0.5, 0.25)])
    tr.add(lp(sad, 3000), at('sad'), gain=0.18)
    fan = np.concatenate([square(hz(m), d) for m, d in ((67, .12), (72, .12), (76, .12), (79, .3), (76, .12), (79, .9))])
    fan2 = np.concatenate([square(hz(m), d, 0.25) for m, d in ((55, .12), (60, .12), (64, .12), (67, .3), (64, .12), (67, .9))])
    tr.add(fan * 0.6 + fan2 * 0.4, at('fanfare'), gain=0.2)
    # UI click.
    n = int(0.05 * SR); t = t_of(n)
    tr.add(bp(rng.standard_normal(n), 2000, 6000) * np.exp(-t * 120) + np.sin(2 * np.pi * 1800 * t) * np.exp(-t * 90) * 0.4, at('click'), gain=0.5)

    def bell(f, dur):
        n = int(dur * SR); t = t_of(n)
        return (np.sin(2 * np.pi * f * t) + 0.4 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 4) + 0.2 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 8)) * np.exp(-t * 3.5)

    # Success chime, phone ping, final resolve.
    ch = np.zeros(int(1.3 * SR)); a = bell(hz(81), 1.3); b = bell(hz(88), 1.1)
    ch += a; ch[int(0.11 * SR):int(0.11 * SR) + len(b)] += b[:len(ch) - int(0.11 * SR)]
    tr.add(ch, at('chime'), gain=0.25)
    pg = np.zeros(int(1.0 * SR)); a = bell(hz(86), 0.9); b = bell(hz(91), 0.8)
    pg[:len(a)] += a; pg[int(0.09 * SR):int(0.09 * SR) + len(b)] += b[:len(pg) - int(0.09 * SR)]
    tr.add(pg, at('ping'), pan=0.2, gain=0.22)
    res = sum(piano(m, 2.2, 0.6) for m in (50, 57, 62, 66, 69))  # D major: the story ends on a lift
    tr.add(res, at('resolve'), gain=0.35)
    return tr.x / (np.max(np.abs(tr.x)) + 1e-9) * 0.95


# ---------------------------------------------------------------- output

def write(name, x, mono=False, normalise=True):
    with tempfile.TemporaryDirectory() as tmp:
        wav = os.path.join(tmp, 'x.wav')
        with wave.open(wav, 'wb') as w:
            w.setnchannels(2)
            w.setsampwidth(2)
            w.setframerate(SR)
            w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
        af = ['-af', 'loudnorm=I=-16:TP=-1.5:LRA=11'] if normalise else []
        ch = ['-ac', '1'] if mono else []
        for ext, codec in (('opus.webm', ['-c:a', 'libopus', '-b:a', '48k' if mono else '64k']),
                           ('mp3', ['-c:a', 'libmp3lame', '-b:a', '64k' if mono else '96k'])):
            out = os.path.join(ROOT, 'assets', f'{name}.{ext}')
            subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, *af, *ch,
                            '-ar', '48000' if ext.startswith('opus') else '44100', *codec, out], check=True)
            print(f'{out}: {os.path.getsize(out) // 1024} KB')


if __name__ == '__main__':
    write('story-calm', calm())
    write('story-tension', tension())
    write('story-drive', drive())
    write('story-sfx', sfx(), mono=True, normalise=False)
