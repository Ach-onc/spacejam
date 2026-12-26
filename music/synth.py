"""A small synthesizer: oscillators, drums, filters, reverb and a mastering chain. Everything is plain numpy."""
import numpy as np
from functools import lru_cache
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.ndimage import maximum_filter1d, uniform_filter1d
SR = 44100
rng = np.random.default_rng(7)
def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def n_(sec): return int(round(sec * SR))
def tt(sec): return np.arange(n_(sec)) / SR
def st(x): return np.stack([x, x]) if x.ndim == 1 else x
def pan(x, p):
    a = (p + 1) * np.pi / 4; return st(x) * np.array([[np.cos(a)], [np.sin(a)]]) * 1.414

# ---------- filters
def filt(x, kind, f, order=2): return sosfilt(butter(order, np.clip(np.asarray(f, float) / (SR / 2), 1e-4, .98), kind, output='sos'), x)
def lp(x, f, o=2): return filt(x, 'low', f, o)
def hp(x, f, o=2): return filt(x, 'high', f, o)
def bp(x, a, b, o=2): return filt(x, 'band', [a, b], o)
def sweep(x, cutoff, kind='low', steps=18):
    """Low or high pass whose cutoff moves: blend between a bank of fixed filters."""
    fs = np.geomspace(60, 18000, steps); pos = np.interp(np.log(np.clip(cutoff, 60, 18000)), np.log(fs), np.arange(steps)); out = np.zeros_like(x)
    for i, f in enumerate(fs):
        w = np.clip(1 - np.abs(pos - i), 0, 1)
        if w.max() > 0: out += filt(x, kind, f) * w
    return out

# ---------- oscillators
def saw(f, n, ph=0.0):
    dt = np.broadcast_to(np.asarray(f, float) / SR, (n,)); p = (ph + np.cumsum(dt) - dt[0]) % 1.0; y = 2 * p - 1
    a = p < dt; t = p[a] / dt[a]; y[a] -= t + t - t * t - 1
    b = p > 1 - dt; t = (p[b] - 1) / dt[b]; y[b] -= t * t + t + t + 1
    return y
def square(f, n, ph=0.0, w=.5): return (saw(f, n, ph) - saw(f, n, ph + w)) * .5
def sine(f, n, ph=0.0): return np.sin(2 * np.pi * (ph + np.cumsum(np.broadcast_to(np.asarray(f, float) / SR, (n,)))))
def adsr(n, a, d, s, r, hold):
    t = np.arange(n) / SR; e = np.minimum(t / max(a, 1e-4), 1) * (s + (1 - s) * np.exp(-np.maximum(t - a, 0) / max(d, 1e-4)))
    return e * np.where(t > hold, np.exp(-(t - hold) / max(r, 1e-4) * 3), 1)

# ---------- instruments: (midi note, seconds) -> stereo
@lru_cache(None)
def supersaw(m, dur, bright=1.0, voices=7, spread=.13):
    r = np.random.default_rng(int(m * 100)); n = n_(dur + .35); L = np.zeros((2, n))
    for i in range(voices):
        c = (i - (voices - 1) / 2) / ((voices - 1) / 2); L += pan(saw(hz(m + c * spread), n, r.random()), c * .8) * (1 if i == voices // 2 else .75)
    L = lp(L, min(2200 * bright + hz(m) * 3, 17000)); return hp(L, 130) * adsr(n, .006, .5, .72, .22, dur) * .16
@lru_cache(None)
def pluck(m, dur=.4, bright=1.0):
    n = n_(dur + .5); t = np.arange(n) / SR; f = hz(m); x = saw(f, n) * .5 + square(f * 1.003, n) * .5; out = np.zeros(n)
    for k, c in enumerate([9000, 4500, 2200, 1100]): out += lp(x, min(c * bright, 17000)) * np.exp(-t / [.018, .05, .12, .3][k])
    return st(out * .3 * np.minimum(t / .002, 1))
@lru_cache(None)
def bell(m, dur=.8):
    n = n_(dur + .9); t = np.arange(n) / SR; f = hz(m)
    x = np.sin(2 * np.pi * f * t + 1.6 * np.exp(-t / .10) * np.sin(2 * np.pi * f * 3.5 * t)) * np.exp(-t / .42) + .35 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t / .2) + .12 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t / .05)
    y = np.sin(2 * np.pi * f * 1.004 * t + 1.6 * np.exp(-t / .09) * np.sin(2 * np.pi * f * 3.5 * t)) * np.exp(-t / .42)
    return np.stack([x * .6 + y * .4, x * .4 + y * .6]) * np.minimum(t / .0015, 1) * .34
@lru_cache(None)
def bubble(m, dur=.12):
    """The 'blop' of a bubble: a sine whose pitch jumps up."""
    n = n_(.22); t = np.arange(n) / SR; f = hz(m) * (1 + 1.1 * (1 - np.exp(-t / .035))); return st(sine(f, n) * np.exp(-t / .045) * np.minimum(t / .003, 1) * .5)
@lru_cache(None)
def chop(m, dur, vowel='a', bend=0.0):
    """A sung-sounding chop: buzzy source through mouth-shaped filters."""
    F = {'a': (850, 1500, 2900), 'o': (480, 900, 2700), 'e': (520, 2000, 2800), 'i': (320, 2500, 3300)}[vowel]
    n = n_(dur + .14); t = np.arange(n) / SR; vib = .16 * np.sin(2 * np.pi * 5.6 * t) * np.clip((t - .12) / .2, 0, 1); f = hz(m + vib - 1.6 * np.exp(-t / .03) + bend * np.clip(t / dur, 0, 1))
    src = saw(f, n) + .5 * saw(f * 1.006, n, .3); out = np.zeros((2, n))
    for i, (c, g) in enumerate(zip(F, (1, .62, .3))): out += pan(bp(src, c * .84, c * 1.18, 1) * g, (i - 1) * .3)
    out += st(hp(rng.standard_normal(n), 5000) * .03 * np.exp(-t / .05)); return out * adsr(n, .012, .3, .8, .08, dur) * .5
@lru_cache(None)
def lead(m, dur, slide=0.0):
    n = n_(dur + .3); t = np.arange(n) / SR; vib = .18 * np.sin(2 * np.pi * 5.2 * t) * np.clip((t - .22) / .3, 0, 1); f = hz(m + vib - slide * np.exp(-t / .04))
    x = square(f, n, 0, .42) * .55 + saw(f * 1.005, n, .2) * .5 + saw(f * .995, n, .7) * .5; x = lp(x, min(3400 + hz(m) * 2.2, 15000)); return pan(x, .1) * adsr(n, .01, .5, .75, .16, dur) * .22
@lru_cache(None)
def pad(m, dur):
    r = np.random.default_rng(int(m * 7)); n = n_(dur + 1.2); L = np.zeros((2, n))
    for i in range(5): L += pan(saw(hz(m + (i - 2) * .06), n, r.random()), (i - 2) * .45)
    return lp(L, 1100, 2) * adsr(n, .5, 1, .9, 1.1, dur) * .09
@lru_cache(None)
def sub(m, dur, drive=1.4):
    n = n_(dur + .06); x = sine(hz(m), n) + .22 * sine(hz(m + 12), n); return st(np.tanh(x * drive) * .55 * adsr(n, .004, 1, .95, .03, dur))
@lru_cache(None)
def bassline(m, dur, bright=1.0):
    n = n_(dur + .08); t = np.arange(n) / SR; x = saw(hz(m), n) * .6 + square(hz(m) * 1.004, n, .1) * .5; y = lp(x, 380) + lp(x, 2600 * bright) * np.exp(-t / .09) * .8
    return st(np.tanh(y * 1.6) * .42 * adsr(n, .003, .3, .7, .04, dur))
@lru_cache(None)
def reese(m, dur, wob=0.0):
    n = n_(dur + .06); t = np.arange(n) / SR; L = np.zeros((2, n))
    for d, p in ((-.22, -.7), (.22, .7), (-.09, .3), (.11, -.3)): L += pan(saw(hz(m + d), n, abs(d) * 3), p)
    cut = 900 + 1500 * (.5 - .5 * np.cos(2 * np.pi * wob * t)) if wob else np.full(n, 1200.); L = np.tanh(sweep(L, cut) * 1.3)
    return (hp(L, 110) * .3 + st(sine(hz(m), n)) * .5) * adsr(n, .005, 1, .95, .04, dur)

# ---------- drums
@lru_cache(None)
def kick(punch=1.0):
    t = tt(.42); f = 47 + 125 * np.exp(-t / .028) + 420 * np.exp(-t / .0045) * punch; return st(np.tanh(sine(f, len(t)) * np.exp(-t / .15) * 1.9) * .92 + hp(rng.standard_normal(len(t)), 3000) * np.exp(-t / .003) * .12)
@lru_cache(None)
def snare(tone=190):
    t = tt(.34); nz = rng.standard_normal((2, len(t))); return st(sine(tone * (1 + .7 * np.exp(-t / .012)), len(t)) * np.exp(-t / .06) * .6) + hp(nz, 1700) * (np.exp(-t / .075) * .34) + bp(nz, 700, 2500) * np.exp(-t / .03) * .3
@lru_cache(None)
def clap():
    t = tt(.4); e = sum(np.where(t >= d, np.exp(-(t - d) / .007), 0) for d in (0, .011, .021)) * .6 + np.where(t >= .03, np.exp(-(t - .03) / .085), 0); return bp(rng.standard_normal((2, len(t))), 900, 6500) * e * .5
@lru_cache(None)
def hat(length=.035):
    t = tt(length * 6 + .02); m = sum(square(f, len(t), i * .13) for i, f in enumerate((4111, 5437, 6283, 8017, 9173))) * .12; return st(hp(m + rng.standard_normal(len(t)) * .5, 7500) * np.exp(-t / length) * .3)
@lru_cache(None)
def crash():
    t = tt(2.6); return hp(rng.standard_normal((2, len(t))), 4200) * np.exp(-t / .65) * .24 * np.minimum(t / .002, 1)
@lru_cache(None)
def tom(m): t = tt(.4); return st(np.tanh(sine(hz(m) * (1 + .9 * np.exp(-t / .03)), len(t)) * np.exp(-t / .13) * 1.5) * .55)
@lru_cache(None)
def snap():
    t = tt(.16); return st(bp(rng.standard_normal(len(t)), 1700, 4200) * np.exp(-t / .016) * .8)
def impact():
    t = tt(3); return st(np.tanh(sine(38 + 60 * np.exp(-t / .12), len(t)) * np.exp(-t / .7) * 1.6) * .6) + lp(rng.standard_normal((2, len(t))), 900) * np.exp(-t / .5) * .35
def riser(dur, up=True):
    t = tt(dur); k = t / dur if up else 1 - t / dur; x = sweep(rng.standard_normal((2, len(t))), 250 * 2 ** (k * 5.6)) * k ** 1.6 * .3
    return x + st(saw(110 * 2 ** (k * 2.4), len(t)) * k ** 2 * .05)

# ---------- mixing
class Bus:
    def __init__(s, sec): s.x = np.zeros((2, n_(sec)))
    def add(s, sig, at, g=1.0):
        i = n_(at); m = min(sig.shape[1], s.x.shape[1] - i)
        if m > 0 and i >= 0: s.x[:, i:i + m] += sig[:, :m] * g
def reverb(x, size=1.8, damp=5200, seed=1):
    r = np.random.default_rng(seed); t = tt(size * 1.4); ir = r.standard_normal((2, len(t))) * np.exp(-t / size * 5.2) * np.minimum(t / .012, 1); ir = hp(lp(ir, damp, 1), 260); ir /= np.sqrt((ir ** 2).sum(1, keepdims=True))
    return np.stack([fftconvolve(x[c], ir[c])[:x.shape[1]] for c in (0, 1)])
def pingpong(x, time, fb=.42, n=5):
    out = np.zeros_like(x); d = n_(time); src = lp(x, 5200, 1)
    for i in range(1, n + 1):
        if d * i < x.shape[1]: out[:, d * i:] += (src if i % 2 else src[::-1])[:, :x.shape[1] - d * i] * fb ** i
    return out
def duck(n, kicks, depth=.75, rel=.24):
    g = np.ones(n); L = n_(rel * 1.6); e = 1 - depth * (1 - np.linspace(0, 1, L) ** 1.5)
    for k in kicks:
        i = n_(k); m = min(L, n - i)
        if m > 0: g[i:i + m] = np.minimum(g[i:i + m], e[:m])
    return uniform_filter1d(g, 90)
def master(x, target=-10.5, ceiling=.94):
    x = hp(x, 28); mid = x.mean(0); side = (x[0] - x[1]) / 2; side = hp(side, 140) * 1.45; mid = mid + .38 * hp(mid, 2200, 1); side = side + .5 * hp(side, 2200, 1); x = np.stack([mid + side, mid - side])      # keep the lows in the middle
    for _ in range(3):
        rms = np.sqrt(np.mean(np.sort(uniform_filter1d((x ** 2).mean(0), n_(.4))[::n_(.1)])[-int(x.shape[1] / n_(.1) * .5):])); x *= 10 ** ((target - 20 * np.log10(rms)) / 20); x = np.tanh(x * .9) / .9
    pk = maximum_filter1d(np.abs(x).max(0), n_(.004)); g = uniform_filter1d(np.minimum(1, ceiling / np.maximum(pk, 1e-6)), n_(.004)); return np.clip(x * g, -ceiling, ceiling)
